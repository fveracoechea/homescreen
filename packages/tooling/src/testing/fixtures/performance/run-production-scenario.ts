import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const repo = process.cwd();
const { runIsolated } = await import(`${repo}/packages/tooling/src/testing/process.ts`);
const { runBrowserSession } = await import(
  `${repo}/packages/tooling/src/testing/browser-session.ts`
);
const { scenarios } = await import(`${repo}/packages/tooling/src/testing/fixtures/explore.ts`);
const [operation, entry, directory] = Bun.argv.slice(2);
const url = Bun.pathToFileURL(entry).href;
const origin = new URL("http://127.0.0.1:39145");
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

if (operation === "child") {
  await runBrowserSession({
    kind: "scenario",
    directory,
    source: import.meta.path,
    url,
    async prepare() {
      const fixture = await scenarios[0].setup({
        fileUrl: url,
        directory,
        home: Bun.env.HOME,
        artifacts: directory,
      });
      try {
        const proxy = Bun.serve({
          hostname: origin.hostname,
          port: Number(origin.port),
          async fetch(request) {
            if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
            const incoming = new URL(request.url);
            const target = new URL(incoming.pathname + incoming.search, fixture.url);
            const response = await fetch(new Request(target, request), { proxy: false });
            const headers = new Headers(response.headers);
            for (const [name, value] of Object.entries(cors)) headers.set(name, value);
            return new Response(response.body, { status: response.status, headers });
          },
        });
        return {
          url,
          run: fixture.run,
          async stop() {
            await proxy.stop(true);
            await fixture.stop();
          },
        };
      } catch (error) {
        await fixture.stop();
        throw error;
      }
    },
    async run(context, prepared) {
      await context.view.cdp("Network.setBlockedURLs", { urls: ["https://*"] });
      await context.view.navigate(context.url);
      await context.waitFor("document.readyState === 'complete'");
      if ((await context.view.evaluate("location.protocol")) !== "file:")
        throw new Error("Expected Explore to run from the unpacked IPK");
      try {
        await prepared.run(context.view);
      } catch (error) {
        const state = await context.view.evaluate(`({
          route: new URL(location.href).searchParams.get("route"),
          titles: document.querySelectorAll("#explore-results a").length,
          status: document.querySelector("#explore-results output, #explore-results h2")?.textContent,
        })`);
        throw new Error(`Explore scenario failed at ${JSON.stringify(state)}`, { cause: error });
      }
      if (context.scriptRequests.size !== 1 || ![...context.scriptRequests][0].endsWith("/main.js"))
        throw new Error("Expected one packaged application script");
    },
  });
} else {
  await mkdir(directory, { recursive: true });
  const runtime = await mkdtemp(join(tmpdir(), "homescreen-explore-"));
  try {
    const bus = `${runtime}/dbus.conf`;
    await Bun.write(
      bus,
      `<busconfig><type>session</type><listen>unix:path=${runtime}/bus</listen><auth>EXTERNAL</auth><policy context="default"><allow user="*"/><allow own="*"/><allow send_destination="*"/><allow receive_sender="*"/></policy></busconfig>`,
    );
    const home = `${runtime}/home`;
    await mkdir(home);
    const result = await runIsolated({
      command: [
        "dbus-run-session",
        `--config-file=${bus}`,
        "--",
        process.execPath,
        import.meta.path,
        "child",
        entry,
        directory,
      ],
      deadline: 35_000,
      env: {
        PATH: Bun.env.PATH,
        BUN_CHROME_PATH: Bun.env.BUN_CHROME_PATH,
        HOME: home,
        XDG_CONFIG_HOME: `${home}/config`,
        XDG_CACHE_HOME: `${home}/cache`,
        XDG_DATA_HOME: `${home}/share`,
        TMPDIR: runtime,
      },
    });
    await Bun.write(`${directory}/result.json`, JSON.stringify(result, null, 2));
    if (result.exit !== 0 || result.timedOut) {
      console.error(result.output);
      process.exitCode = 1;
    } else {
      console.log("Production Explore scenario passed");
    }
  } finally {
    await rm(`${directory}/profile`, { recursive: true, force: true });
    await rm(runtime, { recursive: true, force: true });
  }
}
