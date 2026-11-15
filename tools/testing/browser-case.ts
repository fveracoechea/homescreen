import { expect } from "bun:test";
import { z } from "zod";
import { loadScenarios } from "./scenario";
import { desktopAssertions } from "./desktop.scenarios";
import { runBrowserSession, type BrowserSessionContext } from "./browser-session";

const kind = z
  .enum([
    "product",
    "button",
    "compatibility",
    "storage-write",
    "storage-read",
    "untrusted",
    "failure",
    "timeout",
    "scenario",
  ])
  .parse(process.argv[2]);
const url = z.url().parse(process.argv[3]);
const directory = z.string().min(1).parse(process.argv[4]);

async function prepareScenario() {
  if (kind === "scenario") {
    const module = z.string().parse(process.argv[5]);
    const name = z.string().parse(process.argv[6]);
    const selected = (await loadScenarios([module])).find(({ scenario }) => scenario.name === name);
    if (!selected) throw new Error("Unknown registered browser scenario");
    return await selected.scenario.setup({
      fileUrl: url,
      directory: `${directory}/fixture`,
      artifacts: directory,
      home: z.string().parse(process.env.HOME),
    });
  }
}

async function exerciseCase(context: BrowserSessionContext) {
  const assertions = desktopAssertions(context);
  if (kind === "product") await assertions.product();
  else if (kind === "button") await assertions.button();
  else if (kind === "compatibility") await assertions.compatibility();
  else if (kind === "failure") expect("injected failure").toBe("pass");
  else if (kind === "timeout") {
    await Bun.write(`${directory}/pending.json`, JSON.stringify({ pid: process.pid, ready: true }));
    await context.view.evaluate("new Promise(()=>{})");
  } else await assertions.storage(kind === "storage-write");
}

async function exerciseSession(
  context: BrowserSessionContext,
  prepared: Awaited<ReturnType<typeof prepareScenario>>,
) {
  if (kind === "untrusted") {
    let rejection = "";
    try {
      await context.view.navigate(context.url);
    } catch (cause) {
      rejection = String(cause);
    }
    expect(rejection).toContain("ERR_CERT_AUTHORITY_INVALID");
    return;
  }
  await context.view.navigate(context.url);
  await context.recordStage("navigated");
  await context.waitFor("document.readyState==='complete'");
  if (prepared) await prepared.run(context.view);
  else await exerciseCase(context);
}

await runBrowserSession({
  kind,
  url,
  directory,
  source: import.meta.path,
  prepare: prepareScenario,
  run: exerciseSession,
});
