import { strict as assert } from "node:assert";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const [root, baseline, compiler, candidate, executable, results, certDirectory] = Bun.argv.slice(2);
if (!root || !baseline || !compiler || !candidate || !executable || !results || !certDirectory)
  throw new Error(
    "Usage: wallpaper.ts REPO BASELINE_ENTRY COMPILER_ENTRY CANDIDATE_ENTRY SERVER OUTPUT TLS_DIRECTORY",
  );

const range = parseInt(Bun.env.MEASURE_RUNS ?? "21", 10);
const task = Bun.env.MEASURE_TASK;
const entries = new Map([
  ["baseline", baseline],
  ["compiler", compiler],
  ["candidate", candidate],
]);
const acceptance = ["delayed", "missing", "corrupt", "offline", "late-next", "leave", "warm"];
if (Bun.env.MEASURE_CANDIDATE_ONLY) acceptance.push("pending-first");
if (!task) {
  const runs = await mkdtemp(join(tmpdir(), "homescreen-wallpaper-runs-"));
  async function run(name: string, index = 0) {
    const child = Bun.spawn([process.execPath, import.meta.path, ...Bun.argv.slice(2)], {
      env: {
        ...process.env,
        MEASURE_TASK: name,
        MEASURE_INDEX: String(index),
        MEASURE_RECORDS: runs,
      },
      stdout: "inherit",
      stderr: "inherit",
    });
    assert.equal(await child.exited, 0, `${name} ${index} failed`);
    return Bun.file(`${runs}/${name}-${index}.json`).json();
  }
  try {
    await mkdir(results, { recursive: true });
    const rows = [];
    for (let index = 0; index < range; index++) {
      const variants = Bun.env.MEASURE_CANDIDATE_ONLY ? ["candidate"] : [...entries.keys()];
      const pivot = index % variants.length;
      const order = [...variants.slice(pivot), ...variants.slice(0, pivot)];
      for (const variant of order) rows.push(await run(variant, index));
      await Bun.write(`${results}/samples.json`, JSON.stringify(rows, null, 2));
    }
    const checks: Record<string, unknown> = {};
    for (const mode of Bun.env.MEASURE_TIMINGS_ONLY ? [] : ["development-proxy", ...acceptance]) {
      Object.assign(checks, await run(mode));
      await Bun.write(`${results}/checks.json`, JSON.stringify(checks, null, 2));
    }
    console.log(JSON.stringify({ runsPerVariant: range, scenarios: Object.keys(checks) }));
  } finally {
    await rm(runs, { recursive: true, force: true });
  }
  process.exit(0);
}

const sample = parseInt(Bun.env.MEASURE_INDEX ?? "0", 10);
const record = `${Bun.env.MEASURE_RECORDS}/${task}-${sample}.json`;
const { verifiedBrowserCommand } = await import(
  pathToFileURL(`${root}/packages/tooling/src/testing/browser-policy.ts`).href
);
const { mediaResponse } = await import(
  pathToFileURL(`${root}/apps/tv/src/testing/media-fixtures.ts`).href
);
const { startDev } = await import(pathToFileURL(`${root}/packages/tooling/src/build/dev.ts`).href);

const upstreamPort = 31482;
const upstream = `http://127.0.0.1:${upstreamPort}`;
const selected = "/wallpapers/84eae58f2896cce9.webp";
const next = "/wallpapers/6760c5a578ef62d5.webp";
const third = "/wallpapers/ec963af4357bb192.webp";
const paths = [
  selected,
  next,
  third,
  "/wallpapers/3b5b7a47ed449ce6.webp",
  "/wallpapers/8445929619fbbcdb.webp",
  "/wallpapers/f49890b4b3be698b.webp",
  "/wallpapers/28775ca559de4f94.webp",
  "/wallpapers/4aad6fadb290311c.webp",
];
const full = (file: string) =>
  `document.querySelector('[data-photo][data-slot="home-wallpaper"]')?.style.backgroundImage.includes(${JSON.stringify(file)})`;
const preview = `document.querySelector('[data-slot="home-wallpaper"]')?.style.backgroundImage.startsWith('url("data:image/')`;
const firstFavorite = `document.querySelector('[aria-label="Open YouTube"]')`;
const fresh = await mkdtemp(join(tmpdir(), "homescreen-wallpaper-"));
await mkdir(results, { recursive: true });

const server = Bun.spawn([executable], {
  cwd: fresh,
  env: {
    PATH: process.env.PATH,
    MEDIA_PORT: String(upstreamPort),
    TMDB_API_ACCESS_TOKEN: "synthetic-fixture-token",
  },
  stdout: "ignore",
  stderr: "inherit",
});
type RequestRecord = { path: string; status: number; bytes: number };
let requests: RequestRecord[] = [];
let requested: string[] = [];
let scenario = "normal";
let release = Promise.withResolvers<void>();
const rpcCors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const tls = Bun.serve({
  hostname: "127.0.0.1",
  port: 31481,
  tls: {
    key: Bun.file(`${certDirectory}/localhost.key`),
    cert: Bun.file(`${certDirectory}/localhost.crt`),
  },
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/media/rpc") {
      if (request.method === "OPTIONS")
        return new Response(null, { status: 204, headers: rpcCors });
      const response = await mediaResponse(request);
      const headers = new Headers(response.headers);
      for (const [name, value] of Object.entries(rpcCors)) headers.set(name, value);
      return new Response(response.body, { status: response.status, headers });
    }
    requested.push(pathname);
    let response: Response;
    if (scenario === "missing" && pathname === selected)
      response = new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
    else if (scenario === "corrupt" && pathname === selected)
      response = new Response("bad webp", {
        headers: {
          "content-type": "image/webp",
          "content-length": "8",
          "cache-control": "no-store",
        },
      });
    else {
      if (
        (["delayed", "pending-first"].includes(scenario) && pathname === selected) ||
        (scenario === "late-next" && pathname === next)
      )
        await release.promise;
      response = await fetch(`${upstream}${pathname}`, { method: request.method, proxy: false });
    }
    requests.push({
      path: pathname,
      bytes: Number(response.headers.get("content-length") ?? 0),
      status: response.status,
    });
    return response;
  },
});

const init = `(() => {
  Math.random = () => 0;
  try { localStorage.removeItem('homescreen:wallpaper:nord'); } catch {}
  window.calls = [];
  window.PalmSystem = {};
  window.PalmServiceBridge = class {
    call(uri, data) {
      if (uri.endsWith('/launch')) window.calls.push(JSON.parse(data).id);
      queueMicrotask(() => this.onservicecallback(JSON.stringify({returnValue:true, exist:true})));
    }
    cancel() {}
  };
  const samples = window.wallpaperEvidence = {};
  if (${acceptance.includes(task)}) {
    const interval = window.setInterval;
    window.setInterval = function (callback, delay, ...args) {
      if (delay === 8000 && samples.rotationStart === undefined)
        samples.rotationStart = performance.now();
      return interval.call(window, callback, delay, ...args);
    };
    samples.wallpaperFrames = { blanks: 0, seen: [] };
    requestAnimationFrame(function inspect() {
      const home = document.querySelector('[data-slot="home-wallpapers"]');
      if (home) {
        const layers = Array.from(home.children).filter((layer) => {
          const style = getComputedStyle(layer);
          return style.backgroundImage !== 'none' && Number(style.opacity) > 0;
        });
        if (layers.length === 0) samples.wallpaperFrames.blanks++;
        const image = layers.at(-1)?.style.backgroundImage;
        if (image && !image.startsWith('url("data:') && !samples.wallpaperFrames.seen.includes(image))
          samples.wallpaperFrames.seen.push(image);
      }
      requestAnimationFrame(inspect);
    });
  }
  document.addEventListener('focusin', event => {
    if (event.target.getAttribute('aria-label') !== 'Open YouTube' || samples.focus !== undefined) return;
    samples.focus = performance.now();
    requestAnimationFrame(() => {
      samples.launcherFrame = performance.now();
      samples.focusRing = getComputedStyle(event.target).outlineStyle === 'solid' &&
        getComputedStyle(event.target).outlineColor === 'rgb(136, 192, 208)';
    });
  });
  new MutationObserver(() => {
    if (samples.rail === undefined && document.querySelector('[data-nav-id=trending-movie-693134]'))
      samples.rail = performance.now();
    const layer = document.querySelector('[data-slot="home-wallpaper"]');
    const background = layer?.style.backgroundImage;
    if (background?.startsWith('url("data:image/') && samples.preview === undefined)
      samples.preview = performance.now();
    if (!background || background.startsWith('url("data:') || samples.photoStarted !== undefined) return;
    samples.photoStarted = performance.now();
    const image = new Image();
    image.src = background.slice(5, -2);
    image.decode().then(() => {
      samples.photoDecoded = performance.now();
      samples.photoSize = [image.naturalWidth, image.naturalHeight];
    });
  }).observe(document, {subtree:true, childList:true, attributes:true, attributeFilter:['style','data-slot','data-photo']});
})()`;

async function openBrowser(
  label: string,
  callback: (view: Bun.WebView) => Promise<void>,
  motion = "reduce",
) {
  const view = new Bun.WebView({
    width: 1920,
    height: 1080,
    backend: {
      type: "chrome",
      argv: [
        "--enable-automation",
        ...(Bun.env.MEASURE_IPV4_ONLY ? ["--host-resolver-rules=MAP localhost 127.0.0.1"] : []),
      ],
      path: Bun.env.BUN_CHROME_PATH,
      stderr: "inherit",
    },
    dataStore: { directory: `${fresh}/${label}` },
  });
  try {
    await view.navigate("about:blank");
    await view.resize(1920, 1080);
    const command = verifiedBrowserCommand(await view.cdp("Browser.getBrowserCommandLine"));
    assert.ok(command.arguments.includes(`--user-data-dir=${fresh}/${label}`));
    if (!(await Bun.file(`${results}/browser.json`).exists()))
      await Bun.write(
        `${results}/browser.json`,
        JSON.stringify(await view.cdp("Browser.getVersion"), null, 2),
      );
    await view.cdp("Network.enable");
    await view.cdp("Page.addScriptToEvaluateOnNewDocument", { source: init });
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: motion }],
    });
    await callback(view);
  } finally {
    view.close();
  }
}

async function waitFor(view: Bun.WebView, expression: string, timeout = 3000) {
  await view.evaluate(`new Promise((resolve,reject) => {
    const end = performance.now() + ${timeout};
    function check() {
      if (${expression}) return resolve(true);
      if (performance.now() >= end) return reject(new Error(${JSON.stringify(expression)}));
      requestAnimationFrame(check);
    }
    check();
  })`);
}

async function launch(view: Bun.WebView) {
  await waitFor(view, `!!${firstFavorite} && document.activeElement === ${firstFavorite}`);
  await view.press("Enter");
  await waitFor(view, `window.calls.at(-1) === 'youtube.leanback.v4'`);
}

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt++) {
    if ((await fetch(`${upstream}${selected}`).catch(() => null))?.ok) return;
    if (server.exitCode !== null) throw new Error("Packaged server exited");
    await Bun.sleep(50);
  }
  throw new Error("Packaged server did not serve the selected photo");
}

async function waitForRequest(path: string) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (requested.includes(path)) return;
    await Bun.sleep(25);
  }
  throw new Error(`No request for ${path}`);
}

const checks: Record<string, unknown> = {};
try {
  await waitForServer();
  if (task === "development-proxy") {
    const dev = await startDev(0, upstreamPort);
    try {
      checks.developmentProxy = await Promise.all(
        paths.map(async (path) => {
          const response = await fetch(new URL(path, dev.url));
          const bytes = await response.bytes();
          assert.equal(response.status, 200);
          assert.equal(response.headers.get("content-type"), "image/webp");
          assert.equal(
            response.headers.get("cache-control"),
            "public, max-age=31536000, immutable",
          );
          assert.deepEqual(await new Bun.Image(bytes).metadata(), {
            format: "webp",
            width: 1920,
            height: 1080,
          });
          assert.equal(
            path,
            `/wallpapers/${new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 16)}.webp`,
          );
          return { path, bytes: bytes.byteLength };
        }),
      );
      assert.equal((await fetch(new URL("/wallpapers/unknown.webp", dev.url))).status, 404);
      assert.equal((await fetch(new URL(selected, dev.url), { method: "HEAD" })).status, 404);
      assert.equal((await fetch(new URL(selected, dev.url), { method: "POST" })).status, 404);
      checks.unknownAndNonGet = "404";
    } finally {
      await dev.stop();
    }
  }

  const entry = entries.get(task);
  if (entry) {
    const variant = task;
    await openBrowser(`${variant}-${sample}`, async (view) => {
      const network: unknown[] = [];
      const transfers = new Map<string, { path: string; bodyBytes: number; finished: boolean }>();
      if (Bun.env.MEASURE_TRANSFER) {
        view.addEventListener("Network.responseReceived", ({ data }) => {
          const path = new URL(data.response.url).pathname;
          if (paths.includes(path))
            transfers.set(data.requestId, { path, bodyBytes: 0, finished: false });
        });
        view.addEventListener("Network.dataReceived", ({ data }) => {
          const transfer = transfers.get(data.requestId);
          if (transfer) transfer.bodyBytes += data.dataLength;
        });
        view.addEventListener("Network.loadingFinished", ({ data }) => {
          const transfer = transfers.get(data.requestId);
          if (transfer) transfer.finished = true;
        });
      }
      view.addEventListener("Network.responseReceived", (event) => {
        const { response } = event.data;
        if (!response.url.startsWith("https://localhost:31481/")) return;
        const { timing } = response;
        if (!timing) return;
        network.push({
          path: new URL(response.url).pathname,
          dns: timing.dnsEnd - timing.dnsStart,
          connect: timing.connectEnd - timing.connectStart,
          tls: timing.sslEnd - timing.sslStart,
          headers: timing.receiveHeadersEnd,
        });
      });
      await view.navigate(pathToFileURL(entry).href);
      await waitFor(
        view,
        `window.wallpaperEvidence?.photoDecoded !== undefined &&
          window.wallpaperEvidence?.launcherFrame !== undefined &&
          window.wallpaperEvidence?.rail !== undefined &&
          performance.getEntriesByName('first-contentful-paint').length > 0`,
      );
      const sampleRequests = requests.slice();
      await launch(view);
      if (Bun.env.MEASURE_TRANSFER && variant === "candidate") {
        for (let attempt = 0; attempt < 100; attempt++) {
          if ([...transfers.values()].filter(({ finished }) => finished).length === 2) break;
          await Bun.sleep(25);
        }
        assert.deepEqual(
          [...transfers.values()].sort((a, b) => a.path.localeCompare(b.path)),
          [
            { path: next, bodyBytes: 546758, finished: true },
            { path: selected, bodyBytes: 254094, finished: true },
          ],
        );
      } else {
        assert.equal(transfers.size, 0);
      }
      const measurement = await view.evaluate(`({
          ...window.wallpaperEvidence,
          fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime,
          launch: window.calls.length,
          viewport: [innerWidth, innerHeight],
          scripts: Array.from(document.scripts, (script) => [script.type, script.src.split('/').at(-1)])
        })`);
      assert.deepEqual(measurement.scripts, [["", "main.js"]]);
      assert.deepEqual(measurement.viewport, [1920, 1080]);
      assert.equal(measurement.focusRing, true);
      assert.equal(measurement.launch, 1);
      assert.equal(
        sampleRequests.filter(({ path }) => path === selected).length,
        variant === "candidate" ? 1 : 0,
      );
      assert.ok(sampleRequests.every(({ path }) => paths.includes(path)));
      await Bun.write(
        record,
        JSON.stringify({
          variant,
          sample,
          ...measurement,
          sampleRequests,
          network,
          ...(Bun.env.MEASURE_TRANSFER ? { transfers: [...transfers.values()] } : {}),
        }),
      );
    });
  }

  const url = pathToFileURL(candidate).href;
  for (const mode of acceptance.filter((name) => name === task)) {
    scenario = mode === "leave" ? "late-next" : mode;
    requests = [];
    requested = [];
    release = Promise.withResolvers<void>();
    await openBrowser(`acceptance-${mode}`, async (view) => {
      const activeTile = `!!${firstFavorite} && document.activeElement === ${firstFavorite}`;
      const shelfTop = `document.querySelector('[aria-label="Your Apps"]').getBoundingClientRect().top + scrollY`;
      async function online(up: boolean) {
        await view.cdp("Network.emulateNetworkConditions", {
          offline: !up,
          latency: 0,
          downloadThroughput: -1,
          uploadThroughput: -1,
        });
      }
      if (mode === "offline") await online(false);
      await view.cdp("Page.navigate", { url });
      await waitFor(view, activeTile);
      const tileTop = await view.evaluate(shelfTop);
      if (["delayed", "pending-first", "offline", "missing", "corrupt"].includes(mode)) {
        await waitFor(view, preview);
        assert.equal(
          await view.evaluate(`!!document.querySelector('[data-slot="home-clock"]')`),
          true,
        );
        await launch(view);
        await Bun.write(`${results}/${mode}-preview.png`, await view.screenshot());
      }

      if (mode === "delayed") {
        await waitForRequest(selected);
        release.resolve();
      }
      if (mode === "offline") {
        assert.equal(await view.evaluate("navigator.onLine"), false);
        assert.equal(requests.length, 0);
        await online(true);
      }

      if (mode === "pending-first") {
        await waitForRequest(next);
        await waitFor(view, full(next), 11000);
        assert.equal(requests.some(({ path }) => path === selected), false);
        checks[mode] = { nextVisibleWhileSelectedPending: true };
        return;
      }

      if (mode === "missing" || mode === "corrupt") {
        await waitFor(view, full(next), 11000);
        await waitFor(view, `window.wallpaperEvidence.photoDecoded !== undefined`);
        assert.equal(
          await view.evaluate(`window.wallpaperEvidence.photoSize.join('x')`),
          "1920x1080",
        );
      } else {
        await waitFor(view, full(selected));
      }

      if (mode === "late-next") {
        await waitFor(view, `performance.now() - wallpaperEvidence.rotationStart >= 8500`, 11000);
        assert.equal(await view.evaluate(full(selected)), true);
        assert.deepEqual(requested.slice(0, 3), [selected, next, third]);
        release.resolve();
        await waitFor(view, full(third), 10000);
        const frames = await view.evaluate("window.wallpaperEvidence.wallpaperFrames");
        assert.ok(frames.seen.every((url: string) => !url.includes(next)));
      }

      if (mode === "leave") {
        await waitForRequest(next);
        assert.deepEqual(requested.slice(0, 2), [selected, next]);
        await view.evaluate(`document.querySelector('[data-nav-id=settings]').click()`);
        await waitFor(view, `document.querySelector('h1')?.textContent === 'Settings'`);
        release.resolve();
        await waitFor(view, `performance.now() - wallpaperEvidence.rotationStart >= 8500`, 11000);
        assert.equal(
          await view.evaluate(`!!document.querySelector('[data-slot="home-wallpapers"]')`),
          false,
        );
        checks[mode] = { lateResultDidNotRender: true, requests: requests.slice() };
        return;
      }

      if (mode === "warm") {
        await waitFor(view, `window.wallpaperEvidence.photoDecoded !== undefined`);
        await waitFor(view, full(next), 11000);
        await view.navigate("about:blank");
        const cold = requests.slice();
        requests = [];
        await view.navigate(url);
        await waitFor(view, full(selected));
        await waitFor(view, full(next), 11000);
        assert.equal(requests.filter(({ path }) => path === selected || path === next).length, 0);
        checks.warm = { cold, warm: requests.slice(), noSelectedOrNextTransfer: true };
        return;
      }

      assert.equal(await view.evaluate(activeTile), true);
      assert.equal(await view.evaluate(shelfTop), tileTop);
      const frames = await view.evaluate("window.wallpaperEvidence.wallpaperFrames");
      assert.equal(frames.blanks, 0);
      await Bun.write(`${results}/${mode}-full.png`, await view.screenshot());
      checks[mode] = {
        requests: requests.slice(),
        focusAndLayoutPreserved: true,
        frames,
        firstVisibleFull: await view.evaluate(
          `document.querySelector('[data-slot="home-wallpaper"]').style.backgroundImage`,
        ),
      };
    });
    release.resolve();
  }
  if (!entry) await Bun.write(record, JSON.stringify(checks));
} finally {
  release.resolve();
  tls.stop(true);
  server.kill();
  await server.exited;
  Bun.WebView.closeAll();
  await rm(fresh, { recursive: true, force: true });
}
