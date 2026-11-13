import { z } from "zod";
import type { Phase } from "../src/protocol";

const snapshotSchema = z.object({
  moves: z.number(),
  updates: z.number(),
  dialogs: z.number(),
  revision: z.number(),
  focused: z.string().nullable(),
  dialogOpen: z.boolean(),
  buttons: z.number(),
  recommendations: z.number(),
});
const workSchema = z.object({
  elapsedMs: z.number(),
  operations: z.number(),
  latencyMs: z.array(z.number()),
  snapshot: snapshotSchema,
});
const processSchema = z.object({
  id: z.number(),
  startTime: z.string(),
  type: z.string(),
  cpuTicks: z.number(),
  pssBytes: z.number().nullable(),
});
const metricSchema = z.record(z.string(), z.number());
const memorySchema = z.object({
  heap: z.object({ usedSize: z.number(), totalSize: z.number() }).passthrough(),
  dom: z.object({ documents: z.number(), nodes: z.number(), jsEventListeners: z.number() }),
  processes: z.array(processSchema),
  rendererPssBytes: z.number().nullable(),
  browserTreePssBytes: z.number().nullable(),
});
export const sampleSchema = z.object({
  framework: z.enum(["react", "preact"]),
  pair: z.number(),
  discarded: z.boolean(),
  browser: z.record(z.string(), z.string()),
  ticksPerSecond: z.number(),
  fixtureSignature: z.array(
    z.object({
      text: z.string().nullable(),
      row: z.string().nullable(),
      column: z.string().nullable(),
      image: z.string().nullable(),
    }),
  ),
  startup: z.object({
    launcherReadyMs: z.number(),
    readyObservedMs: z.number(),
    taskMs: z.number(),
    rendererCpuMs: z.number(),
    browserTreeCpuMs: z.number(),
    metrics: metricSchema,
    memory: memorySchema,
  }),
  blankMemory: memorySchema,
  warmMemory: memorySchema,
  phases: z.array(
    workSchema.extend({
      phase: z.enum(["idle", "navigation", "updates", "dialogs"]),
      taskMs: z.number(),
      scriptMs: z.number(),
      layoutMs: z.number(),
      styleMs: z.number(),
      rendererCpuMs: z.number(),
      browserTreeCpuMs: z.number(),
      beforeMetrics: metricSchema,
      afterMetrics: metricSchema,
      beforeProcesses: z.array(processSchema),
      afterProcesses: z.array(processSchema),
      memory: memorySchema,
    }),
  ),
  naturalFinalMemory: memorySchema,
  retainedMemory: memorySchema,
  errors: z.array(z.string()),
  requests: z.array(z.string()),
});

async function processes() {
  const pending = [process.pid];
  const seen = new Set<number>();
  const found: z.infer<typeof processSchema>[] = [];
  while (pending.length) {
    const id = pending.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    try {
      for (const path of new Bun.Glob("*/children").scanSync({
        cwd: `/proc/${id}/task`,
        onlyFiles: true,
      })) {
        const children = await Bun.file(`/proc/${id}/task/${path}`).text();
        for (const child of children.trim().split(/\s+/)) if (child) pending.push(Number(child));
      }
      if (id === process.pid) continue;
      const stat = await Bun.file(`/proc/${id}/stat`).text();
      const fields = stat
        .slice(stat.lastIndexOf(")") + 2)
        .trim()
        .split(/\s+/);
      const command = await Bun.file(`/proc/${id}/cmdline`).text();
      const pssText = await Bun.file(`/proc/${id}/smaps_rollup`)
        .text()
        .catch(() => "");
      const pss = pssText.match(/^Pss:\s+(\d+) kB/m);
      found.push({
        id,
        startTime: fields[19],
        type: command.match(/--type=([^\0\s]+)/)?.[1] ?? "browser",
        cpuTicks: Number(fields[11]) + Number(fields[12]),
        pssBytes: pss ? Number(pss[1]) * 1024 : null,
      });
    } catch (error) {
      // Processes can exit between enumerating children and reading their files.
      if (await Bun.file(`/proc/${id}/stat`).exists()) throw error;
    }
  }
  if (!found.some((entry) => entry.type === "renderer"))
    throw new Error("No WebView renderer found in the process tree");
  return found;
}

function cpuDelta(
  before: z.infer<typeof processSchema>[],
  after: z.infer<typeof processSchema>[],
  ticksPerSecond: number,
  type?: string,
) {
  const byId = new Map(before.map((entry) => [`${entry.id}:${entry.startTime}`, entry]));
  let ticks = 0;
  for (const entry of after)
    if (!type || entry.type === type)
      ticks += entry.cpuTicks - (byId.get(`${entry.id}:${entry.startTime}`)?.cpuTicks ?? 0);
  return (ticks * 1000) / ticksPerSecond;
}

async function metrics(view: Bun.WebView) {
  const result = z
    .object({ metrics: z.array(z.object({ name: z.string(), value: z.number() })) })
    .parse(await view.cdp("Performance.getMetrics"));
  const values = Object.fromEntries(result.metrics.map(({ name, value }) => [name, value]));
  for (const required of [
    "TaskDuration",
    "ScriptDuration",
    "LayoutDuration",
    "RecalcStyleDuration",
  ]) {
    if (!Number.isFinite(values[required])) throw new Error(`Browser lacks metric ${required}`);
  }
  return values;
}

async function memory(view: Bun.WebView) {
  const heap = memorySchema.shape.heap.parse(await view.cdp("Runtime.getHeapUsage"));
  const dom = memorySchema.shape.dom.parse(await view.cdp("Memory.getDOMCounters"));
  const entries = await processes();
  const renderers = entries.filter((entry) => entry.type === "renderer");
  return {
    heap,
    dom,
    processes: entries,
    browserTreePssBytes: entries.every((entry) => entry.pssBytes !== null)
      ? entries.reduce((sum, entry) => sum + (entry.pssBytes ?? 0), 0)
      : null,
    rendererPssBytes: renderers.every((entry) => entry.pssBytes !== null)
      ? renderers.reduce((sum, entry) => sum + (entry.pssBytes ?? 0), 0)
      : null,
  };
}

const paintOpportunity =
  "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))";

async function work(view: Bun.WebView, phase: Phase, scale: number) {
  if (phase !== "navigation")
    return workSchema.parse(
      await view.evaluate(`window.prototype.run(${JSON.stringify(phase)}, ${scale})`),
    );
  const start = performance.now();
  const latencyMs = [];
  const operations = Math.max(1, Math.round(180 * scale));
  for (let index = 0; index < operations; index++) {
    const before = performance.now();
    await view.press(index % 12 === 11 ? "ArrowDown" : "ArrowRight");
    await view.evaluate(paintOpportunity);
    latencyMs.push(performance.now() - before);
    const delay = 50 - (performance.now() - before);
    if (delay > 0) await Bun.sleep(delay);
  }
  return {
    elapsedMs: performance.now() - start,
    operations,
    latencyMs,
    snapshot: snapshotSchema.parse(await view.evaluate("window.prototype.snapshot()")),
  };
}

export async function measure(
  framework: "react" | "preact",
  origin: string,
  scale: number,
  pair: number,
) {
  const clock = Bun.spawnSync(["getconf", "CLK_TCK"]);
  const ticksPerSecond = Number(clock.stdout.toString().trim());
  if (clock.exitCode || ticksPerSecond <= 0) throw new Error("Cannot read Linux CPU tick rate");
  const errors: string[] = [];
  const requests: string[] = [];
  await using view = new Bun.WebView({
    width: 1920,
    height: 1080,
    backend: {
      type: "chrome",
      url: false,
      ...(Bun.env.BUN_CHROME_PATH ? { path: Bun.env.BUN_CHROME_PATH } : {}),
      argv: ["--force-device-scale-factor=1"],
    },
    console: (type, ...args) => {
      if (type === "error") errors.push(args.map(String).join(" "));
    },
  });
  try {
    await view.navigate("about:blank");
    await view.cdp("Emulation.setDeviceMetricsOverride", {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 1,
      mobile: false,
    });
    if (
      (await view.evaluate(
        "innerWidth === 1920 && innerHeight === 1080 && devicePixelRatio === 1",
      )) !== true
    ) {
      throw new Error("WebView did not apply the controlled viewport");
    }
    view.addEventListener("Runtime.exceptionThrown", (event) => {
      if (event instanceof MessageEvent) errors.push(JSON.stringify(event.data));
    });
    view.addEventListener("Network.requestWillBeSent", (event) => {
      if (event instanceof MessageEvent) {
        const data = z.object({ request: z.object({ url: z.string() }) }).parse(event.data);
        requests.push(new URL(data.request.url).pathname);
      }
    });
    await view.cdp("Performance.enable", { timeDomain: "timeTicks" });
    await view.cdp("Network.enable");
    await view.cdp("Network.setCacheDisabled", { cacheDisabled: true });
    const browser = z.record(z.string(), z.string()).parse(await view.cdp("Browser.getVersion"));
    const blankMemory = await memory(view);
    const beforeStartup = await processes();
    const initialMetrics = await metrics(view);
    await view.navigate(`${origin}/${framework}/`);
    await view.evaluate(
      `new Promise((resolve, reject) => { const start = performance.now(); function check() { if (window.prototype?.ready) resolve(true); else if (performance.now() - start > 10000) reject(new Error('Prototype not ready')); else requestAnimationFrame(check); } check(); })`,
    );
    await view.evaluate(paintOpportunity);
    const startupMetrics = await metrics(view);
    const afterStartup = await processes();
    const startup = {
      launcherReadyMs: z.number().parse(await view.evaluate("window.prototype.launcherReadyMs")),
      readyObservedMs: z.number().parse(await view.evaluate("performance.now()")),
      taskMs: (startupMetrics.TaskDuration - initialMetrics.TaskDuration) * 1000,
      rendererCpuMs: cpuDelta(beforeStartup, afterStartup, ticksPerSecond, "renderer"),
      browserTreeCpuMs: cpuDelta(beforeStartup, afterStartup, ticksPerSecond),
      metrics: startupMetrics,
      memory: await memory(view),
    };
    const fixtureSignature = sampleSchema.shape.fixtureSignature.parse(
      await view.evaluate(
        `Array.from(document.querySelectorAll('main button')).map(button => ({text: button.textContent, row: button.getAttribute('data-row'), column: button.getAttribute('data-col'), image: button.querySelector('img')?.getAttribute('src') ?? null}))`,
      ),
    );
    for (const phase of ["navigation", "updates", "dialogs"] satisfies Phase[])
      await work(view, phase, 0.1);
    const warmMemory = await memory(view);
    const phases = [];
    for (const phase of ["idle", "navigation", "updates", "dialogs"] satisfies Phase[]) {
      const beforeState = snapshotSchema.parse(await view.evaluate("window.prototype.snapshot()"));
      const beforeCpu = await processes();
      const before = await metrics(view);
      const result = await work(view, phase, scale);
      const after = await metrics(view);
      const afterCpu = await processes();
      const expectedMoves = beforeState.moves + (phase === "navigation" ? result.operations : 0);
      const expectedUpdates = beforeState.updates + (phase === "updates" ? result.operations : 0);
      const expectedDialogs =
        beforeState.dialogs + (phase === "dialogs" ? result.operations / 2 : 0);
      let expectedFocus = beforeState.focused;
      if (phase === "navigation") {
        let [row, column] = (beforeState.focused ?? "0:0").split(":").map(Number);
        const lengths = [6, 12, 12, 12, 4];
        for (let index = 0; index < result.operations; index++) {
          if (index % 12 === 11) {
            row = (row + 1) % 5;
            column = Math.min(column, lengths[row] - 1);
          } else column = (column + 1) % lengths[row];
        }
        expectedFocus = `${row}:${column}`;
      }
      const state = result.snapshot;
      if (
        state.moves !== expectedMoves ||
        state.updates !== expectedUpdates ||
        state.dialogs !== expectedDialogs ||
        state.revision !== expectedUpdates ||
        state.dialogOpen ||
        state.focused !== expectedFocus ||
        state.buttons !== 46 ||
        state.recommendations !== 36
      ) {
        throw new Error(`Unequal work in ${framework}/${phase}: ${JSON.stringify(result)}`);
      }
      phases.push({
        phase,
        ...result,
        taskMs: (after.TaskDuration - before.TaskDuration) * 1000,
        scriptMs: (after.ScriptDuration - before.ScriptDuration) * 1000,
        layoutMs: (after.LayoutDuration - before.LayoutDuration) * 1000,
        styleMs: (after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000,
        rendererCpuMs: cpuDelta(beforeCpu, afterCpu, ticksPerSecond, "renderer"),
        browserTreeCpuMs: cpuDelta(beforeCpu, afterCpu, ticksPerSecond),
        beforeMetrics: before,
        afterMetrics: after,
        beforeProcesses: beforeCpu,
        afterProcesses: afterCpu,
        memory: await memory(view),
      });
    }
    const naturalFinalMemory = await memory(view);
    await view.cdp("HeapProfiler.collectGarbage");
    const retainedMemory = await memory(view);
    if (errors.length) throw new Error(errors.join("; "));
    return {
      framework,
      pair,
      discarded: pair < 0,
      browser,
      ticksPerSecond,
      fixtureSignature,
      startup,
      blankMemory,
      warmMemory,
      phases,
      naturalFinalMemory,
      retainedMemory,
      errors,
      requests,
    };
  } finally {
    view.close();
    Bun.WebView.closeAll();
  }
}

if (import.meta.main) {
  const framework = z.enum(["react", "preact"]).parse(Bun.argv[2]);
  console.log(
    JSON.stringify(await measure(framework, Bun.argv[3], Number(Bun.argv[4]), Number(Bun.argv[5]))),
  );
}
