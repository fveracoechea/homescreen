import { serve } from "./serve";
import { sampleSchema } from "./sample";
import type { Phase } from "../src/protocol";
import manifest from "../package.json";

const pairs = Number(Bun.env.PAIRS ?? 6);
const warmupPairs = Number(Bun.env.WARMUP_PAIRS ?? 1);
const scale = Number(Bun.env.SCALE ?? 1);
const output = Bun.env.OUTPUT ?? "results.local";
if (process.platform !== "linux")
  throw new Error("This runner uses Linux /proc for process CPU and PSS measurements.");
if (
  !Number.isInteger(pairs) ||
  pairs < 1 ||
  !Number.isInteger(warmupPairs) ||
  warmupPairs < 0 ||
  scale <= 0 ||
  !Number.isFinite(scale)
) {
  throw new Error("PAIRS must be positive, WARMUP_PAIRS nonnegative, and SCALE positive.");
}

function stats(values: number[]) {
  if (!values.length) return { median: null, min: null, max: null };
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    min: sorted[0],
    max: sorted.at(-1)!,
  };
}

const server = serve(0);
const runs: (typeof sampleSchema._output)[] = [];
const builds = [];
const sourceHash = new Bun.CryptoHasher("sha256");
const sourcePaths = ["bun.lock", "index.html"];
for (const pattern of ["src/**/*", "scripts/*.ts", "*.json"]) {
  const matches = [
    ...new Bun.Glob(pattern).scanSync({ cwd: `${import.meta.dir}/..`, onlyFiles: true }),
  ];
  if (!matches.length) throw new Error(`No source files matched ${pattern}`);
  sourcePaths.push(...matches);
}
for (const path of sourcePaths.sort()) {
  sourceHash.update(path);
  sourceHash.update(await Bun.file(`${import.meta.dir}/../${path}`).arrayBuffer());
}
for (const framework of ["react", "preact"]) {
  const files = [];
  for (const path of new Bun.Glob("**/*").scanSync({
    cwd: `${import.meta.dir}/../dist/${framework}`,
    onlyFiles: true,
  })) {
    const bytes = new Uint8Array(
      await Bun.file(`${import.meta.dir}/../dist/${framework}/${path}`).arrayBuffer(),
    );
    files.push({
      path,
      bytes: bytes.length,
      gzipBytes: Bun.gzipSync(bytes).length,
      sha256: new Bun.CryptoHasher("sha256").update(bytes).digest("hex"),
    });
  }
  builds.push({ framework, files });
}
const environment = {
  date: new Date().toISOString(),
  bun: Bun.version,
  platform: process.platform,
  arch: process.arch,
  cpu: (await Bun.file("/proc/cpuinfo").text()).match(/^model name\s+: (.+)$/m)?.[1],
  governor: await Bun.file("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor")
    .text()
    .catch(() => "unavailable"),
  loadBefore: await Bun.file("/proc/loadavg").text(),
  dependencies: manifest.dependencies,
  tooling: manifest.devDependencies,
  sourceSha256: sourceHash.digest("hex"),
  sourcePaths,
  lockSha256: new Bun.CryptoHasher("sha256")
    .update(await Bun.file(`${import.meta.dir}/../bun.lock`).arrayBuffer())
    .digest("hex"),
  viewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  browserDriver: "Bun.WebView; Chrome backend; url:false; fresh Bun subprocess per sample",
  browserFlags: "Bun 1.4.4 defaults (including --disable-gpu), plus --force-device-scale-factor=1",
  cache: "disabled; fresh Chrome process/profile per sample; OS disk cache not reset",
  timeDomain: "timeTicks",
  pairs,
  warmupPairs,
  scale,
};

try {
  for (let pair = -warmupPairs; pair < pairs; pair++) {
    const order: ("react" | "preact")[] =
      Math.abs(pair) % 2 === 0 ? ["react", "preact"] : ["preact", "react"];
    for (const framework of order) {
      console.log(`${pair < 0 ? "Discarded warm-up" : `Pair ${pair + 1}/${pairs}`}: ${framework}`);
      try {
        const child = Bun.spawn(
          [
            process.execPath,
            `${import.meta.dir}/sample.ts`,
            framework,
            server.url.origin,
            String(scale),
            String(pair),
          ],
          {
            stdout: "pipe",
            stderr: "inherit",
            timeout: Math.max(120_000, scale * 60_000),
          },
        );
        const text = await new Response(child.stdout).text();
        if ((await child.exited) !== 0)
          throw new Error(`WebView sample failed (${framework}); ${text}`);
        const run = sampleSchema.parse(JSON.parse(text));
        if (
          runs.length &&
          JSON.stringify(run.fixtureSignature) !== JSON.stringify(runs[0].fixtureSignature)
        ) {
          throw new Error("The builds did not render identical fixture content");
        }
        runs.push(run);
        await Bun.write(
          `${output}/raw.json`,
          JSON.stringify({ environment, builds, runs }, null, 2),
        );
      } catch (error) {
        await Bun.write(
          `${output}/failure.json`,
          JSON.stringify({ environment, framework, pair, error: String(error), runs }, null, 2),
        );
        throw error;
      }
    }
  }
  const measured = runs.filter((run) => !run.discarded);
  const summary = ["react", "preact"].map((framework) => {
    const selected = measured.filter((run) => run.framework === framework);
    return {
      framework,
      launcherReadyMs: stats(selected.map((run) => run.startup.launcherReadyMs)),
      startupRendererCpuMs: stats(selected.map((run) => run.startup.rendererCpuMs)),
      retainedHeapMiB: stats(selected.map((run) => run.retainedMemory.heap.usedSize / 1024 ** 2)),
      rendererPssMiB: stats(
        selected.flatMap((run) =>
          run.naturalFinalMemory.rendererPssBytes === null
            ? []
            : [run.naturalFinalMemory.rendererPssBytes / 1024 ** 2],
        ),
      ),
      browserTreePssMiB: stats(
        selected.flatMap((run) =>
          run.naturalFinalMemory.browserTreePssBytes === null
            ? []
            : [run.naturalFinalMemory.browserTreePssBytes / 1024 ** 2],
        ),
      ),
      phases: (["idle", "navigation", "updates", "dialogs"] satisfies Phase[]).map((phase) => {
        const rows = selected.flatMap((run) => run.phases.filter((row) => row.phase === phase));
        return {
          phase,
          rendererCpuMs: stats(rows.map((row) => row.rendererCpuMs)),
          taskMs: stats(rows.map((row) => row.taskMs)),
          browserTreeCpuMs: stats(rows.map((row) => row.browserTreeCpuMs)),
          elapsedMs: stats(rows.map((row) => row.elapsedMs)),
          latencyMedianMs: stats(rows.flatMap((row) => row.latencyMs)).median,
        };
      }),
    };
  });
  const pairedDifferences = Array.from({ length: pairs }, (_, pair) => {
    const react = measured.find((run) => run.pair === pair && run.framework === "react")!;
    const preact = measured.find((run) => run.pair === pair && run.framework === "preact")!;
    return {
      pair,
      preactMinusReactRetainedHeapBytes:
        preact.retainedMemory.heap.usedSize - react.retainedMemory.heap.usedSize,
      phases: react.phases.map((row, index) => ({
        phase: row.phase,
        preactMinusReactRendererCpuMs: preact.phases[index].rendererCpuMs - row.rendererCpuMs,
      })),
    };
  });
  await Bun.write(
    `${output}/summary.json`,
    JSON.stringify({ environment, summary, pairedDifferences }, null, 2),
  );
  console.log(JSON.stringify(summary, null, 2));
  console.log(`Saved raw samples and summary to ${output}`);
} finally {
  await server.stop(true);
}
