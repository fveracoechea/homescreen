import { expect } from "bun:test";
import { Schema } from "effect";
import { verifiedBrowserCommand } from "./browser-policy";

const decodeNetworkRequest = Schema.decodeUnknownSync(
  Schema.Struct({
    data: Schema.Struct({
      type: Schema.String,
      request: Schema.Struct({ url: Schema.String }),
    }),
  }),
);

interface Prepared {
  url: string;
  run(view: Bun.WebView): Promise<void>;
  stop(): void | Promise<void>;
}

export interface BrowserSessionContext {
  view: Bun.WebView;
  url: string;
  directory: string;
  requests: string[];
  scriptRequests: ReadonlySet<string>;
  waitFor(expression: string): Promise<void>;
  recordStage(name: string): Promise<void>;
}

interface RunBrowserSessionInput {
  kind: string;
  url: string;
  directory: string;
  source: string;
  prepare(): Promise<Prepared | undefined>;
  run(context: BrowserSessionContext, prepared: Prepared | undefined): Promise<void>;
}

export async function runBrowserSession(input: RunBrowserSessionInput) {
  const { kind, directory } = input;
  const errors: string[] = [];
  const requests: string[] = [];
  const scriptRequests = new Set<string>();
  const stages: { name: string; at: number }[] = [];
  let view: Bun.WebView | undefined;
  let prepared: Prepared | undefined;
  async function recordStage(name: string) {
    stages.push({ name, at: performance.now() });
    await Bun.write(`${directory}/stage.json`, JSON.stringify(stages));
  }

  try {
    await recordStage("setup");
    prepared = await input.prepare();
    view = new Bun.WebView({
      backend: {
        type: "chrome",
        url: false,
        argv: ["--enable-automation"],
        stderr: "inherit",
        ...(process.env.BUN_CHROME_PATH ? { path: process.env.BUN_CHROME_PATH } : {}),
      },
      dataStore: { directory: `${directory}/profile` },
      width: 1920,
      height: 1080,
      console: (type, ...args) => {
        if (type === "error") errors.push(args.map(String).join(" "));
      },
    });
    await recordStage("browser-created");
    await view.navigate("about:blank");
    await view.resize(1920, 1080);
    await recordStage("browser-ready");
    if (process.env.HOMESCREEN_BROWSER_READY_FILE)
      await Bun.write(
        process.env.HOMESCREEN_BROWSER_READY_FILE,
        JSON.stringify({ pid: process.pid, at: performance.now() }),
      );
    const command = verifiedBrowserCommand(await view.cdp("Browser.getBrowserCommandLine"));
    await Bun.write(
      `${directory}/browser.json`,
      JSON.stringify({ command, version: await view.cdp("Browser.getVersion") }, null, 2),
    );
    await recordProcesses(directory);
    await view.cdp("Network.enable");
    await view.cdp("Runtime.enable");
    view.addEventListener("Network.requestWillBeSent", (event) => {
      const parsed = decodeNetworkRequest(event);
      if (/^https?:/.test(parsed.data.request.url)) requests.push(parsed.data.request.url);
      if (parsed.data.type === "Script") scriptRequests.add(parsed.data.request.url);
    });
    view.addEventListener("Runtime.exceptionThrown", () => errors.push("Uncaught page exception"));
    const current = view;
    await input.run(
      {
        view,
        url: prepared?.url ?? input.url,
        directory,
        requests,
        scriptRequests,
        recordStage,
        waitFor: async (expression) => {
          await current.evaluate(
            `new Promise((resolve,reject)=>{const end=Date.now()+3000;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
          );
        },
      },
      prepared,
    );
    expect(errors).toEqual([]);
    await recordStage("assertions-complete");
    console.log(
      JSON.stringify({
        kind,
        pid: process.pid,
        userAgent: await view.evaluate("navigator.userAgent"),
        requests,
        errors,
        result: "passed",
      }),
    );
  } catch (error) {
    try {
      if (view) await Bun.write(`${directory}/failure.png`, await view.screenshot());
    } catch {}
    await Bun.write(
      `${directory}/failure.json`,
      JSON.stringify({ kind, error: String(error), errors, requests }, null, 2),
    );
    throw error;
  } finally {
    try {
      await recordStage("cleanup");
      await prepared?.stop();
    } finally {
      view?.close();
      Bun.WebView.closeAll();
    }
  }
}

async function recordProcesses(directory: string) {
  const processList = Bun.spawnSync(["ps", "-eo", "pid=,pgid="], {
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(processList.exitCode).toBe(0);
  const processInfo: { id: number }[] = [];
  const rows = processList.stdout
    .toString()
    .trim()
    .split("\n")
    .map((line) => {
      const [id, group] = line.trim().split(/\s+/).map(Number);
      return { id, group };
    });
  const group = rows.find((row) => row.id === process.pid)?.group;
  expect(Number.isSafeInteger(group)).toBe(true);
  for (const row of rows)
    if (row.id !== undefined && row.group === group && row.id !== process.pid)
      processInfo.push({ id: row.id });
  expect(processInfo.length > 1).toBe(true);
  await Bun.write(`${directory}/processes.json`, JSON.stringify({ processInfo }));
}
