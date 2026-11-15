import { expect } from "bun:test";
import { z } from "zod";
import { loadScenarios } from "./scenario";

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
const errors: string[] = [];
const requests: string[] = [];
const stages: { name: string; at: number }[] = [];
async function recordStage(name: string) {
  stages.push({ name, at: performance.now() });
  await Bun.write(`${directory}/stage.json`, JSON.stringify(stages));
}
let view: Bun.WebView;
function createView() {
  return new Bun.WebView({
    backend: {
      type: "chrome",
      url: false,
      argv: ["--enable-automation"],
      stderr: "inherit",
      ...(process.env.BUN_CHROME_PATH ? { path: process.env.BUN_CHROME_PATH } : {}),
    },
    dataStore: { directory: `${directory}/profile` },
    width: 1280,
    height: 800,
    console: (type, ...args) => {
      if (type === "error") errors.push(args.map(String).join(" "));
    },
  });
}

async function waitFor(expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+3000;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}
async function heading(text: string) {
  await waitFor(`document.querySelector('h1')?.textContent===${JSON.stringify(text)}`);
}
async function product() {
  const initial = new URL(url).searchParams.get("route");
  await heading(
    initial === "/settings" ? "Companion settings" : initial ? "Screen not found" : "Overview",
  );
  expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
  if (!initial) {
    await Bun.write(`${directory}/overview.png`, await view.screenshot());
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.textContent")).toBe("Overview");
    await view.press("Tab");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.textContent")).toBe(
      "Open companion settings",
    );
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineStyle")).toBe(
      "solid",
    );
    await view.press("Enter");
    await heading("Companion settings");
  } else {
    await view.reload();
    await heading(initial === "/settings" ? "Companion settings" : "Screen not found");
    await view.click("nav a");
    await heading("Overview");
    await view.click("main button");
    await heading("Companion settings");
  }
  await Bun.write(`${directory}/settings.png`, await view.screenshot());
  expect(await view.evaluate("document.body.textContent.includes('Not configured')")).toBe(true);
  expect(await view.evaluate("document.querySelectorAll('input').length")).toBe(0);
  await view.reload();
  await heading("Companion settings");
  await view.evaluate("history.back()");
  await heading("Overview");
  await view.evaluate("history.forward()");
  await heading("Companion settings");
  await view.click("nav a");
  await heading("Overview");
  await view.click("nav a:nth-child(2)");
  await heading("Companion settings");
  expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
  expect(requests).toEqual([]);
}
async function button() {
  await heading("Button examples");
  await view.press("Tab");
  expect(await view.evaluate("document.activeElement?.id")).toBe("enabled");
  expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe("2px");
  await view.press("Enter");
  await view.press("Space");
  await view.click("#enabled");
  expect(await view.evaluate("document.querySelector('#events').textContent")).toBe(
    "click:true:true;click:true:true;click:true:true;",
  );
  await view.click("#disabled");
  await view.click("#busy");
  expect(await view.evaluate("document.querySelector('#events').textContent")).toBe(
    "click:true:true;click:true:true;click:true:true;",
  );
  expect(await view.evaluate("document.querySelector('#busy').getAttribute('aria-busy')")).toBe(
    "true",
  );
  expect(await view.evaluate("getComputedStyle(document.querySelector('#disabled')).opacity")).toBe(
    "0.5",
  );
  expect(
    await view.evaluate("getComputedStyle(document.querySelector('#secondary')).backgroundColor"),
  ).toBe("rgb(255, 255, 255)");
  await view.evaluate("document.querySelector('#enabled').focus()");
  await view.press("Tab");
  expect(await view.evaluate("document.activeElement?.id")).toBe("secondary");
}
async function compatibility() {
  await heading("Router compatibility");
  await waitFor("document.querySelector('#query')?.textContent==='synthetic'");
  expect(await view.evaluate("document.querySelector('#stable').textContent")).toBe("true:0");
  expect(await view.evaluate("document.querySelector('#fetch-schema').textContent")).toBe(
    "function",
  );
  expect(await view.evaluate("document.querySelector('#callbacks').textContent")).toBe("");
  await view.click("aside button");
  await waitFor("document.querySelector('#stable').textContent==='true:1'");
  await view.click("a");
  await waitFor("document.querySelector('#callbacks').textContent.includes('start:/slow')");
  await view.click("main > button");
  await waitFor("document.querySelector('h2')?.textContent==='Resolved test route'");
  expect(await view.evaluate("document.querySelector('#callbacks').textContent")).toBe(
    "start:/slow;change:/slow;",
  );
  await view.click("#ready");
  await waitFor("document.querySelector('h2')?.textContent==='Ready test route'");
  const before = await view.evaluate("document.querySelector('#callbacks').textContent");
  await view.click("main > button:nth-of-type(2)");
  await waitFor("document.querySelector('#location').textContent==='/ready?search=only'");
  expect(await view.evaluate("document.querySelector('#callbacks').textContent")).toBe(before);
  expect(requests).toEqual([]);
}
async function storage() {
  expect(await view.evaluate("isSecureContext")).toBe(true);
  expect(await view.evaluate("document.title")).toBe("Disposable HTTPS fixture");
  expect(await view.evaluate("document.cookie")).toBe("");
  expect(await view.evaluate("localStorage.getItem('isolation')")).toBeNull();
  expect(await view.evaluate("indexedDB.databases().then(d=>d.map(x=>x.name))")).toEqual([]);
  if (kind === "storage-write") {
    await view.evaluate(
      "(()=>{document.cookie='isolation=written; SameSite=Strict';localStorage.setItem('isolation','written')})()",
    );
    await view.evaluate(
      "new Promise((resolve,reject)=>{const r=indexedDB.open('isolation',1);r.onupgradeneeded=()=>r.result.createObjectStore('values');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result;const t=db.transaction('values','readwrite');t.objectStore('values').put('written','key');t.oncomplete=()=>{db.close();resolve(true)}}})",
    );
    expect(await view.evaluate("document.cookie")).toContain("isolation=written");
    expect(await view.evaluate("localStorage.getItem('isolation')")).toBe("written");
    expect(await view.evaluate("indexedDB.databases().then(d=>d.map(x=>x.name))")).toEqual([
      "isolation",
    ]);
  } else {
    expect(await view.evaluate("document.cookie")).toBe("");
    expect(await view.evaluate("localStorage.getItem('isolation')")).toBeNull();
    expect(await view.evaluate("indexedDB.databases().then(d=>d.map(x=>x.name))")).toEqual([]);
  }
}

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

async function exerciseCase() {
  if (kind === "product") await product();
  else if (kind === "button") await button();
  else if (kind === "compatibility") await compatibility();
  else if (kind === "failure") expect("injected failure").toBe("pass");
  else if (kind === "timeout") {
    await Bun.write(`${directory}/pending.json`, JSON.stringify({ pid: process.pid, ready: true }));
    await view.evaluate("new Promise(()=>{})");
  } else await storage();
}

async function recordProcesses() {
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

async function run() {
  let prepared: Awaited<ReturnType<typeof prepareScenario>>;
  try {
    await recordStage("setup");
    prepared = await prepareScenario();
    view = createView();
    await recordStage("browser-created");
    if (process.env.__STRYKER_ACTIVE_MUTANT__)
      await Bun.write(
        `${directory}/mutation.json`,
        JSON.stringify({ id: process.env.__STRYKER_ACTIVE_MUTANT__, source: import.meta.path }),
      );
    await view.navigate("about:blank");
    await recordStage("browser-ready");
    if (process.env.HOMESCREEN_BROWSER_READY_FILE)
      await Bun.write(
        process.env.HOMESCREEN_BROWSER_READY_FILE,
        JSON.stringify({ pid: process.pid, at: performance.now() }),
      );
    const command = z
      .object({ arguments: z.array(z.string()) })
      .parse(await view.cdp("Browser.getBrowserCommandLine"));
    expect(
      command.arguments.some((argument) =>
        /ignore-certificate|ignore-ssl|disable-web-security|allow-insecure|no-sandbox/.test(
          argument,
        ),
      ),
    ).toBe(false);
    await Bun.write(
      `${directory}/browser.json`,
      JSON.stringify({ command, version: await view.cdp("Browser.getVersion") }, null, 2),
    );
    await recordProcesses();
    await view.cdp("Network.enable");
    if (kind === "untrusted") {
      let rejection = "";
      try {
        await view.navigate(url);
      } catch (cause) {
        rejection = String(cause);
      }
      expect(rejection).toContain("ERR_CERT_AUTHORITY_INVALID");
      console.log(JSON.stringify({ kind, pid: process.pid, result: "passed" }));
      return;
    }
    await view.cdp("Runtime.enable");
    view.addEventListener("Network.requestWillBeSent", (event) => {
      const parsed = z
        .object({ data: z.object({ type: z.string(), request: z.object({ url: z.string() }) }) })
        .parse(event);
      if (/^https?:/.test(parsed.data.request.url)) requests.push(parsed.data.request.url);
    });
    view.addEventListener("Runtime.exceptionThrown", () => errors.push("Uncaught page exception"));
    await view.navigate(prepared?.url ?? url);
    await recordStage("navigated");
    await waitFor("document.readyState==='complete'");
    if (prepared) await prepared.run(view);
    else await exerciseCase();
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
    } catch {
      /* The original failure remains authoritative if the browser has closed. */
    }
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

await run();
