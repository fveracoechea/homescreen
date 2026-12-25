import { expect } from "bun:test";
import { ConfigProvider, Layer, Logger } from "effect";
import { FetchHttpClient, HttpRouter } from "effect/http";
import { MediaRpc } from "../../../../../apps/server/src/modules/media-rpc/main";
import { serveMediaFixture } from "../media-server";
import type { BrowserScenario } from "../scenario";

const id = 42;
const titles = [
  {
    kind: "movie",
    route: "movies",
    rpc: "Film",
    name: "Fixture Movie",
    detail: "#film-title",
    retry: "retry-movie-details",
    loading: "Loading movie details",
  },
  {
    kind: "tv",
    route: "tv",
    rpc: "Show",
    name: "Fixture TV show",
    detail: "#show-title",
    retry: "retry-tv-details",
    loading: "Loading TV details",
  },
] as const;

type Title = (typeof titles)[number];
type Outcome = "leave" | "shared" | "outage" | "not-found";

function movieOrShow(title: Title) {
  return title.kind === "movie" ? { id, title: title.name } : { id, name: title.name };
}

function titleUpstream(title: Title, outcome: Outcome) {
  const started = Promise.withResolvers<void>();
  const disconnected = Promise.withResolvers<number>();
  const path = `/3/${title.kind}/${id}`;
  const events = { starts: 0, disconnects: 0 };
  const encode = new TextEncoder();
  let complete = () => {};
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      switch (new URL(request.url).pathname) {
        case path: {
          events.starts += 1;
          if (events.starts > 1) return Response.json(movieOrShow(title));
          if (outcome === "outage") return new Response(null, { status: 503 });
          if (outcome === "not-found") return new Response(null, { status: 404 });
          return new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(encode.encode("{"));
                complete = () => {
                  controller.enqueue(encode.encode(JSON.stringify(movieOrShow(title)).slice(1)));
                  controller.close();
                };
                started.resolve();
              },
              cancel() {
                events.disconnects += 1;
                disconnected.resolve(performance.now());
              },
            }),
            { headers: { "content-type": "application/json" } },
          );
        }
        case `${path}/credits`:
        case `${path}/aggregate_credits`:
          return Response.json({ cast: [], crew: [] });
        case `${path}/watch/providers`:
          return Response.json({ results: {} });
        default:
          return Response.json({ results: [] });
      }
    },
  });
  const send = globalThis.fetch;
  const fetch = Object.assign(
    (input: string | URL | Request, init?: RequestInit) => {
      const { pathname, search } = new URL(input instanceof Request ? input.url : input);
      return send(new URL(pathname + search, upstream.url), init);
    },
    { preconnect: send.preconnect },
  );
  return {
    events,
    started: started.promise,
    disconnected: disconnected.promise,
    complete: () => complete(),
    stop: () => upstream.stop(true),
    fetch,
  };
}

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve, reject) => {
      const end = Date.now() + 2500;
      function check() {
        if (${expression}) resolve(true);
        else if (Date.now() > end) reject(new Error(${JSON.stringify(expression)}));
        else requestAnimationFrame(check);
      }
      check();
    })`,
  );
}

async function passRecoveryInterval(view: Bun.WebView) {
  const expired = Promise.withResolvers<void>();
  const onExpiry = () => expired.resolve();
  view.addEventListener("Emulation.virtualTimeBudgetExpired", onExpiry);
  try {
    await view.cdp("Emulation.setVirtualTimePolicy", {
      policy: "pauseIfNetworkFetchesPending",
      budget: 31_000,
    });
    await expired.promise;
  } finally {
    view.removeEventListener("Emulation.virtualTimeBudgetExpired", onExpiry);
    await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance" });
  }
}

function fitsRoute(title: Title, container = "main") {
  return `document.querySelector('${container} ${title.detail}')?.textContent === ${JSON.stringify(title.name)}`;
}

function inspectErrors(view: Bun.WebView, retry: string) {
  return view.evaluate(`(() => {
    const selector = '[data-nav-id=${retry}]';
    const probe = { seen: Boolean(document.querySelector(selector)) };
    new MutationObserver(() => { probe.seen ||= Boolean(document.querySelector(selector)); })
      .observe(document.body, { childList: true, subtree: true });
    window.detailErrorProbe = probe;
  })()`);
}

async function assertLeaving(
  view: Bun.WebView,
  title: Title,
  outcome: "leave" | "shared",
  upstream: ReturnType<typeof titleUpstream>,
) {
  const loading = `[aria-label="${title.loading}"]`;
  await Promise.all([upstream.started, waitFor(view, `document.querySelector('main ${loading}')`)]);
  if (outcome === "shared")
    await waitFor(view, `document.querySelector('#detail-observer ${loading}')`);
  await inspectErrors(view, title.retry);
  const leaving = performance.now();
  await view.evaluate("document.querySelector('[data-nav-id=overview]').click()");
  await waitFor(
    view,
    `document.querySelector('#home-heading') && !document.querySelector('main ${loading}')`,
  );
  if (outcome === "shared") {
    upstream.complete();
    await waitFor(view, fitsRoute(title, "#detail-observer"));
    expect(upstream.events).toEqual({ starts: 1, disconnects: 0 });
    expect(await view.evaluate("window.detailErrorProbe.seen")).toBe(false);
    return {};
  }

  const disconnected = await Promise.race([upstream.disconnected, Bun.sleep(1500)]);
  if (disconnected === undefined) throw new Error("Navigation did not close the upstream body");
  await passRecoveryInterval(view);
  expect(upstream.events).toEqual({ starts: 1, disconnects: 1 });
  expect(await view.evaluate("window.detailErrorProbe.seen")).toBe(false);
  await view.evaluate("history.back()");
  await waitFor(view, fitsRoute(title));
  expect(upstream.events).toEqual({ starts: 2, disconnects: 1 });
  return { disconnectMs: disconnected - leaving };
}

async function assertFailure(
  view: Bun.WebView,
  title: Title,
  outcome: "outage" | "not-found",
  upstream: ReturnType<typeof titleUpstream>,
) {
  const retry = `document.querySelector('[data-nav-id=${title.retry}]')`;
  await waitFor(view, retry);
  expect(upstream.events.starts).toBe(1);
  await passRecoveryInterval(view);
  if (outcome === "not-found") {
    expect(upstream.events.starts).toBe(1);
    expect(await view.evaluate(`Boolean(${retry})`)).toBe(true);
    await view.evaluate(`${retry}.click()`);
  }
  await waitFor(view, fitsRoute(title));
  expect(upstream.events.starts).toBe(2);
}

export const scenarios = titles.flatMap((title) =>
  (["leave", "shared", "outage", "not-found"] as const).map((outcome): BrowserScenario => ({
    name: `detail-${title.kind}-${outcome}`,
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const upstream = titleUpstream(title, outcome);
      const warnings: unknown[] = [];
      const rpc = HttpRouter.toWebHandler(
        MediaRpc.layer.pipe(
          Layer.provideMerge([
            Layer.succeed(FetchHttpClient.Fetch, upstream.fetch),
            ConfigProvider.layer(
              ConfigProvider.fromUnknown({ TMDB_API_ACCESS_TOKEN: "fixture-only" }),
            ),
            Logger.layer([
              Logger.make(({ message, logLevel }) => {
                if (logLevel === "Warn" || logLevel === "Error") warnings.push(message);
              }),
            ]),
          ]),
        ),
        { disableLogger: true },
      );
      const fixture = serveMediaFixture(fileUrl, rpc.handler);
      const url = new URL(fixture.url);
      url.searchParams.set("route", `/${title.route}/${id}`);
      if (outcome === "shared") url.searchParams.set(`observe-${title.kind}`, String(id));
      return {
        url: url.href,
        async stop() {
          fixture.stop();
          await rpc.dispose();
          await upstream.stop();
        },
        async run(view) {
          const timing =
            outcome === "leave" || outcome === "shared"
              ? await assertLeaving(view, title, outcome, upstream)
              : await assertFailure(view, title, outcome, upstream);
          expect(warnings).toEqual(
            outcome === "outage"
              ? [[`${title.rpc} unavailable`, { reason: "provider-rejection", status: 503 }]]
              : [],
          );
          await Bun.write(
            `${artifacts}/detail-cancellation.json`,
            JSON.stringify({ ...upstream.events, ...timing, warnings }, null, 2),
          );
        },
      };
    },
  })),
);
