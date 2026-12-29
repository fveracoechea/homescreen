import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startTrace } from "./trace";
const repo = process.cwd();
const { mediaResponse, weatherRpcResponse } = await import(
  `${repo}/apps/tv/src/testing/media-fixtures`
);
const { verifiedBrowserCommand } = await import(
  `${repo}/packages/tooling/src/testing/browser-policy`
);
const { runIsolated } = await import(`${repo}/packages/tooling/src/testing/process`);

const defaultOrigin = "https://homescreen.veracoechea.com";
const origin = new URL(Bun.env.HOMESCREEN_WORKLOAD_API_ORIGIN ?? defaultOrigin).origin;
if (origin !== defaultOrigin && new URL(origin).hostname !== "127.0.0.1")
  throw new Error(
    "The workload API origin must be the package default or an isolated loopback server",
  );
const viewport = { width: 1920, height: 1080 };
const favorite = 'button[aria-label="Open YouTube"]:not(:disabled):not([aria-disabled=true])';
const discovery = '#trending-panel [data-nav-row="trending"]';
const weather = '[data-slot="weather-current"]';
const grid = "document.querySelectorAll('#explore-results a')";
const accent = "rgb(136, 192, 208)";

interface Rpc {
  id: string;
  tag: string;
  payload: { page?: number; kind?: string; query?: string };
}

interface Pause {
  requestId: string;
  networkId?: string;
  request: { url: string; method: string; postData?: string };
}

function pageProbe(launcher: string, discovery: string, mode: string) {
  const globals = window as Window & {
    PalmSystem?: object;
    PalmServiceBridge?: unknown;
    evidence?: unknown;
  };
  const evidence = {
    launcher: null as number | null,
    launcherFocus: null as number | null,
    discovery: null as number | null,
    selected: null as string | null,
    firstFullDecode: null as number | null,
    launches: [] as string[],
    input: [] as { value: string; ms: number }[],
    keyAt: 0,
    focusFrame: null as {
      at: number;
      previousOutline: string;
      outline: string;
      target: string | undefined;
    } | null,
    scrollAt: 0,
    frameGaps: [] as number[],
    watchFrames: false,
    traceLabel: "",
    renders: [] as [string, number?][],
    commits: [] as unknown[],
    commitDurations: [] as number[],
  };
  globals.evidence = evidence;
  if (mode === "profile") {
    const stamp = console.timeStamp.bind(console);
    console.timeStamp = (...args: unknown[]) => {
      const [name, start, end] = args;
      if (name === "Commit" && typeof start === "number" && typeof end === "number")
        evidence.commitDurations.push(end - start);
      Reflect.apply(stamp, console, args);
    };
  }
  globals.PalmSystem = {};
  globals.PalmServiceBridge = class {
    onservicecallback = (_reply: string) => {};
    call(uri: string, params: string) {
      if (uri.endsWith("/launch")) evidence.launches.push(JSON.parse(params).id);
      queueMicrotask(() => this.onservicecallback('{"returnValue":true,"exist":true}'));
    }
    cancel() {}
  };
  const random = Math.random;
  Math.random = () => 0;
  let previousFrame = 0;
  addEventListener("focusin", (event) => {
    if (
      evidence.launcherFocus === null &&
      event.target instanceof Element &&
      event.target.matches(launcher)
    )
      evidence.launcherFocus = performance.now();
  });
  addEventListener(
    "keydown",
    (event) => {
      evidence.keyAt = performance.now();
      if (
        event.key.length === 1 &&
        event.target instanceof HTMLInputElement &&
        event.target.dataset.navId === "title-search"
      ) {
        const field = event.target;
        const at = evidence.keyAt;
        requestAnimationFrame(() =>
          evidence.input.push({ value: field.value, ms: performance.now() - at }),
        );
      }
      if (!event.key.startsWith("Arrow")) return;
      const previous = document.activeElement;
      evidence.focusFrame = null;
      requestAnimationFrame(() => {
        const next = document.activeElement;
        if (!(next instanceof HTMLElement) || !previous) return;
        evidence.focusFrame = {
          at: performance.now(),
          target: next.dataset.navId,
          outline: getComputedStyle(next.querySelector("[data-focus-ring]") ?? next).outlineColor,
          previousOutline: getComputedStyle(previous.querySelector("[data-focus-ring]") ?? previous)
            .outlineColor,
        };
        if (evidence.traceLabel) performance.mark(`${evidence.traceLabel}:focus`);
      });
      if (evidence.traceLabel) performance.mark(`${evidence.traceLabel}:input`);
    },
    true,
  );
  addEventListener("scroll", () => (evidence.scrollAt = performance.now()), true);
  requestAnimationFrame(function sample(now) {
    if (evidence.watchFrames && previousFrame) evidence.frameGaps.push(now - previousFrame);
    previousFrame = now;
    if (evidence.launcher === null && document.activeElement?.matches(launcher))
      evidence.launcher = performance.now();
    if (evidence.discovery === null && document.querySelector(discovery))
      evidence.discovery = performance.now();
    const selected = document.documentElement?.dataset.homeWallpaper;
    if (selected && evidence.selected === null) {
      Math.random = random;
      evidence.selected = selected;
      if (mode === "decode" && selected.endsWith(".webp")) {
        const photo = new Image();
        photo.src = `./media/${selected}`;
        photo.decode().then(
          () => (evidence.firstFullDecode = performance.now()),
          () => {},
        );
      }
    }
    if (
      mode === "decode" &&
      selected &&
      !selected.endsWith(".webp") &&
      evidence.firstFullDecode === null &&
      document.querySelector('[data-slot="home-wallpaper"][data-photo]')
    )
      evidence.firstFullDecode = performance.now();
    requestAnimationFrame(sample);
  });
}

function titles(rpc: Rpc) {
  const { id, payload } = rpc;
  const { page = 1, kind = "movie", query = "" } = payload;
  const items = Array.from({ length: 24 }, (_, index) => {
    const n = (page - 1) * 24 + index;
    return {
      id: 693134 - 71 + n,
      kind,
      title: `${query || "Title"} ${n}`,
      overview: "",
      year: "2026",
      rating: 8.1,
      poster: null,
      artwork: null,
      trailer: null,
    };
  });
  return Response.json([
    {
      _tag: "Exit",
      requestId: id,
      exit: { _tag: "Success", value: { source: "live", items, total: 72 } },
    },
  ]);
}

async function fixture(view: Bun.WebView, mode: string) {
  const started = new Map<number, number>();
  const replied = new Map<number, number>();
  const errors: unknown[] = [];
  const scripts = new Set<string>();
  const requests: string[] = [];
  const remote = ["Discovery", "TrendingToday", "Weather"];
  let cdpQueue: Promise<unknown> = Promise.resolve();
  function cdp(method: string, parameters: object) {
    const result = cdpQueue.then(() => view.cdp(method, parameters));
    cdpQueue = result.catch(() => {});
    return result;
  }
  await view.cdp("Network.enable");
  await view.cdp("Network.setCacheDisabled", { cacheDisabled: true });
  await view.cdp("Fetch.enable", { patterns: [{ urlPattern: "http*" }] });
  view.addEventListener("Network.requestWillBeSent", ({ data }) => {
    if (data.type === "Script") scripts.add(new URL(data.request.url).pathname.split("/").at(-1));
  });
  view.addEventListener("Fetch.requestPaused", ({ data }) => {
    respond(data as Pause).catch((error) => errors.push(error));
  });
  async function respond(input: Pause) {
    const { requestId, request, networkId } = input;
    const url = new URL(request.url);
    if (
      origin !== defaultOrigin &&
      url.origin === origin &&
      mode !== "fail" &&
      request.method === "GET" &&
      /^\/wallpapers\/[a-f0-9]{16}\.webp$/.test(url.pathname)
    ) {
      await cdp("Fetch.continueRequest", { requestId });
      return;
    }
    if (request.url !== `${origin}/media/rpc`) {
      await cdp("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
      return;
    }

    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "POST, OPTIONS",
      "content-type": "application/json",
    };
    let response: Response;
    let rpc: Rpc | undefined;
    if (request.method === "OPTIONS") {
      response = new Response(null, { status: 204 });
    } else {
      const postData =
        request.postData ??
        (await cdp("Network.getRequestPostData", { requestId: networkId })).postData;
      rpc = JSON.parse(postData);
      if (!rpc) throw new Error("Missing RPC message");
      requests.push(rpc.tag);
      response = await payload(
        rpc,
        new Request(request.url, { method: request.method, body: postData }),
      );
    }

    const body = Buffer.from(await response.arrayBuffer()).toString("base64");
    if (rpc?.tag === "Explore") replied.set(rpc.payload.page ?? 1, performance.now());
    await cdp("Fetch.fulfillRequest", {
      requestId,
      responseCode: response.status,
      responseHeaders: Object.entries(headers).map(([name, value]) => ({ name, value })),
      ...(body ? { body } : {}),
    });
  }

  async function payload(rpc: Rpc, request: Request) {
    if (rpc.tag === "Explore") {
      const { page = 1, query } = rpc.payload;
      started.set(page, performance.now());
      if (page > 1 || query) await Bun.sleep(100);
      return titles(rpc);
    }
    if (remote.includes(rpc.tag) && mode === "fail") return new Response(null, { status: 503 });
    if (remote.includes(rpc.tag) && mode === "slow") await Bun.sleep(1800);
    return (
      (await weatherRpcResponse(request, {
        _tag: "Success",
        value: {
          weather: {
            temperatureF: 51.4,
            conditionCode: 2,
            timeZone: "UTC",
            isDay: true,
            hourly: [],
            nextDays: [],
          },
        },
      })) ?? (await mediaResponse(request))
    );
  }

  return { errors, replied, requests, scripts, started };
}

async function measure(file: string, mode: string, motion: string, directory: string) {
  let trace: Awaited<ReturnType<typeof startTrace>> | undefined;
  const view = new Bun.WebView({
    backend: {
      type: "chrome",
      url: false,
      argv: ["--enable-automation", ...(mode === "trace" ? ["--remote-debugging-port=0"] : [])],
      ...(Bun.env.BUN_CHROME_PATH ? { path: Bun.env.BUN_CHROME_PATH } : {}),
    },
    dataStore: { directory: `${directory}/profile` },
    ...viewport,
  });
  try {
    await view.navigate("about:blank");
    await view.resize(viewport.width, viewport.height);
    verifiedBrowserCommand(await view.cdp("Browser.getBrowserCommandLine"));
    const browser = (await view.cdp("Browser.getVersion")).product;
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: motion }],
    });
    const rpc = await fixture(view, mode);
    await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
      source: `(${pageProbe})(${JSON.stringify(favorite)}, ${JSON.stringify(discovery)}, ${JSON.stringify(mode)})`,
    });
    const url = Bun.pathToFileURL(resolve(file));
    await view.navigate(url.href);

    const sample = (expression: string) =>
      view.evaluate(`new Promise((resolve, reject) => {
      const end = performance.now() + 6000;
      requestAnimationFrame(function check() {
        if (${expression}) resolve(performance.now());
        else if (performance.now() > end) reject(new Error(${JSON.stringify(expression)}));
        else requestAnimationFrame(check);
      });
    })`);
    await sample("evidence.launcher !== null");
    await view.press("Enter");
    await sample("evidence.launches.length === 1");
    const discoveryReady =
      mode === "fail"
        ? "document.querySelector('[data-nav-id=retry-trending]')"
        : "evidence.discovery !== null";
    if (mode === "slow") {
      const early = await view.evaluate(
        `evidence.discovery === null && !document.querySelector(${JSON.stringify(weather)})`,
      );
      if (!early) throw new Error("Launcher activation did not precede delayed remote sections");
    }
    await sample(discoveryReady);
    if (mode !== "fail") await sample(`document.querySelector(${JSON.stringify(weather)})`);
    await sample("performance.getEntriesByName('first-contentful-paint', 'paint').length === 1");
    if (mode === "decode") await sample("evidence.firstFullDecode !== null");
    if (![...rpc.requests].includes("Weather"))
      throw new Error("Weather fixture was not exercised");
    const startup = await view.evaluate(`({
      fcp: performance.getEntriesByName('first-contentful-paint', 'paint')[0].startTime,
      launcher: evidence.launcher,
      launcherFocus: evidence.launcherFocus,
      discovery: evidence.discovery,
      selected: evidence.selected,
      firstFullDecode: evidence.firstFullDecode,
      launched: evidence.launches[0],
      viewport: [innerWidth, innerHeight],
      motion: matchMedia('(prefers-reduced-motion: reduce)').matches
    })`);
    if (mode === "trace") trace = await startTrace(`${directory}/profile`);
    const timings = ["interaction", "profile", "trace"].includes(mode)
      ? await interactions()
      : undefined;
    const frameTrace = await trace?.stop();
    trace = undefined;
    if (mode === "interaction" || mode === "fail") {
      if (mode === "interaction") await view.navigate(url.href);
      await sample("document.querySelector('#home-heading')");
      await routes();
    }
    if (rpc.errors.length) throw new Error(`Fixture error: ${String(rpc.errors[0])}`);
    const scriptList = [...rpc.scripts];
    if (JSON.stringify(scriptList) !== '["main.js"]')
      throw new Error(`Unexpected script requests: ${JSON.stringify(scriptList)}`);
    return { browser, mode, motion, startup, timings, frameTrace, scripts: scriptList };

    async function routes() {
      await view.evaluate("document.querySelector('[data-nav-id=screen-tabs]').focus()");
      if (mode === "fail") {
        for (const direction of ["Right", "Right", "Left", "Left", "Right", "Right"])
          await view.press(`Arrow${direction}`);
        await sample(
          `document.querySelector('main h1')?.textContent === 'Settings' &&
           document.activeElement?.dataset.navId === 'settings' && scrollY === 0 &&
           new URL(location.href).searchParams.get('route') === '/settings'`,
        );
        await view.press("ArrowLeft");
        await view.press("ArrowLeft");
        await sample(
          `document.querySelector('#home-heading') &&
           document.activeElement?.dataset.navId === 'overview' && scrollY === 0`,
        );
      }
      await view.press("ArrowRight");
      await sample("document.querySelector('#explore-controls')");
      await view.press("ArrowRight");
      await sample("document.querySelector('h1')?.textContent === 'Settings'");
      await view.press("ArrowLeft");
      await view.press("ArrowLeft");
      await view.press("ArrowRight");
      await sample("document.querySelector('#explore-controls')");
      if (new URL(await view.evaluate("location.href")).pathname !== url.pathname)
        throw new Error("Logical route escaped the packaged index");
      await view.reload();
      await sample("document.querySelector('#explore-controls')");
    }

    async function interactions() {
      async function profileStart() {
        if (mode === "profile")
          await view.evaluate(
            "(() => { evidence.commits = []; evidence.renders = []; evidence.commitDurations = []; })()",
          );
      }

      async function profileEnd(existing = 0) {
        if (mode !== "profile") return;
        return view.evaluate(`(() => {
          const attempts = {};
          const posters = {existing: 0, new: 0};
          for (const [name, id] of evidence.renders) {
            attempts[name] = (attempts[name] || 0) + 1;
            if (name === 'PosterCard' && ${existing} > 0) {
              if (id < ${693134 - 71 + existing}) posters.existing++;
              else posters.new++;
            }
          }
          return {
            attempts, posters, commitDurations: evidence.commitDurations,
            commits: evidence.commits.map(([id, phase, actualDuration, baseDuration, startTime, commitTime]) =>
              ({phase, actualDuration, baseDuration, renderToCommitTimestamp: commitTime - startTime}))
          };
        })()`);
      }

      if (mode === "profile")
        await sample("evidence.commits.length > 0 && evidence.renders.length > 0");
      await view.scrollTo("#trending-tab-week");
      await profileStart();
      const categoryStart = performance.now();
      await view.click("#trending-tab-week");
      await sample(
        `document.querySelector('#trending-tab-week[aria-selected=true]') &&
          document.querySelector(${JSON.stringify(discovery)}) &&
          !document.querySelector('[data-nav-id=trending-movie-693134]')`,
      );
      const category = performance.now() - categoryStart;
      const categoryProfile = await profileEnd();
      await view.navigate(new URL("?route=%2Fexplore", url).href);
      await sample(`${grid}.length === 24`);
      const moves: Record<number, unknown[]> = {};
      const moveProfiles: Record<number, unknown> = {};
      const appends: unknown[] = [];
      for (const count of [24, 48, 72]) {
        const firstInGroup = count - 24;
        await view.evaluate(`${grid}[${firstInGroup}].focus()`);
        await Bun.sleep(350);
        await profileStart();
        const rows = [];
        for (const [index, key] of [
          [firstInGroup + 1, "ArrowRight"],
          [firstInGroup, "ArrowLeft"],
          [firstInGroup + 6, "ArrowDown"],
          [firstInGroup, "ArrowUp"],
        ] as const) {
          await view.evaluate(
            `(() => {
              evidence.frameGaps = [];
              evidence.watchFrames = true;
              evidence.traceLabel = ${JSON.stringify(mode === "trace" ? `move-${count}-${rows.length}` : "")};
            })()`,
          );
          await view.press(key);
          await sample(
            `document.activeElement === ${grid}[${index}] &&
              evidence.focusFrame?.target === document.activeElement.dataset.navId`,
          );
          await Bun.sleep(380);
          const row = await view.evaluate(`(() => {
            evidence.watchFrames = false;
            if (evidence.traceLabel) performance.mark(evidence.traceLabel + ':end');
            evidence.traceLabel = '';
             return {
               ringSample: evidence.focusFrame.at - evidence.keyAt,
               outline: evidence.focusFrame.outline,
               previousOutline: evidence.focusFrame.previousOutline,
               scrollSettle: evidence.scrollAt >= evidence.keyAt ? evidence.scrollAt - evidence.keyAt : null,
               frameGapsOver25ms: evidence.frameGaps.filter(gap => gap > 25).length
             };
           })()`);
          if (row.outline !== accent || row.previousOutline === accent)
            throw new Error(`Focus ring did not move on first sampled frame at ${count} titles`);
          rows.push(row);
        }
        moves[count] = rows;
        if (mode === "profile") moveProfiles[count] = await profileEnd(count);
        if (count === 72) break;
        const page = count / 24 + 1;
        await profileStart();
        const start = performance.now();
        await view.evaluate(`${grid}[${count - 1}].focus()`);
        let whilePending: unknown;
        if (mode === "profile") {
          await sample(
            "document.querySelector('[aria-label=\"Loading titles\"], #explore-results ol[aria-busy=true])",
          );
          whilePending = await profileEnd(count);
          await profileStart();
        }
        await sample(`${grid}.length === ${count + 24}`);
        appends.push({
          page,
          wall: performance.now() - start,
          fixture: (rpc.replied.get(page) ?? start) - (rpc.started.get(page) ?? start),
          responseToSample: performance.now() - (rpc.replied.get(page) ?? start),
          whilePending,
          arrived: await profileEnd(count),
        });
      }

      await view.scrollTo("[data-nav-id=title-search]");
      await view.click("[data-nav-id=title-search]");
      await profileStart();
      const searchStart = performance.now();
      await view.press("a");
      await Bun.sleep(35);
      await view.press("b");
      await Bun.sleep(35);
      await view.press("c");
      await sample(`${grid}[0]?.textContent.includes('abc 0') && ${grid}.length === 24`);
      const search = performance.now() - searchStart;
      const input = await view.evaluate("evidence.input");
      if (JSON.stringify(input.map(({ value }: { value: string }) => value)) !== '["a","ab","abc"]')
        throw new Error(`Unexpected search input samples: ${JSON.stringify(input)}`);
      const searchProfile = await profileEnd();
      return {
        category,
        appends,
        moves,
        search,
        input,
        categoryProfile,
        moveProfiles,
        searchProfile,
      };
    }
  } finally {
    trace?.close();
    view.close();
    Bun.WebView.closeAll();
  }
}

async function run(file: string, mode: string, motion: string) {
  const sandbox = await mkdtemp(join(tmpdir(), "homescreen-perf-"));
  try {
    const home = `${sandbox}/home`;
    await mkdir(home);
    await Bun.write(
      `${sandbox}/dbus.conf`,
      `<busconfig><type>session</type><listen>unix:path=${sandbox}/bus</listen><auth>EXTERNAL</auth><policy context="default"><allow user="*"/><allow own="*"/><allow send_destination="*"/><allow receive_sender="*"/></policy></busconfig>`,
    );
    const result = await runIsolated({
      command: [
        "dbus-run-session",
        `--config-file=${sandbox}/dbus.conf`,
        "--",
        process.execPath,
        import.meta.path,
        "child",
        resolve(file),
        mode,
        motion,
        sandbox,
      ],
      env: {
        PATH: Bun.env.PATH ?? "",
        ...(Bun.env.BUN_CHROME_PATH ? { BUN_CHROME_PATH: Bun.env.BUN_CHROME_PATH } : {}),
        ...(Bun.env.HOMESCREEN_WORKLOAD_API_ORIGIN
          ? { HOMESCREEN_WORKLOAD_API_ORIGIN: Bun.env.HOMESCREEN_WORKLOAD_API_ORIGIN }
          : {}),
        HOME: home,
        XDG_CONFIG_HOME: `${home}/config`,
        XDG_CACHE_HOME: `${home}/cache`,
        XDG_DATA_HOME: `${home}/share`,
        TMPDIR: sandbox,
      },
      deadline: 45000,
    });
    if (result.exit !== 0 || result.timedOut) throw new Error(result.output);
    return Bun.file(`${sandbox}/result.json`).json();
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
}

const [command, ...args] = Bun.argv.slice(2);
if (command === "child") {
  const [file, mode, motion, directory] = args;
  await Bun.write(
    `${directory}/result.json`,
    JSON.stringify(await measure(file, mode, motion, directory)),
  );
} else {
  const [mode, motion, count, output, ...files] = args;
  if (command !== "compare" || !files.length || !Number.isInteger(Number(count)))
    throw new Error(
      "Usage: workload.ts compare MODE MOTION COUNT RESULT_JSON INDEX_HTML [INDEX_HTML...]",
    );
  const samples: unknown[][] = files.map(() => []);
  for (let index = 0; index < Number(count); index++) {
    for (let position = 0; position < files.length; position++) {
      const variant = (position + index) % files.length;
      samples[variant].push(await run(files[variant], mode, motion));
    }
    await Bun.write(output, JSON.stringify(samples, null, 2) + "\n");
    console.log(`Recorded sample ${index + 1} for ${files.length} variant(s)`);
  }
}
