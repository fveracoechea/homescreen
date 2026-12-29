import { expect } from "bun:test";
import { ConfigProvider, Layer, Logger } from "effect";
import { FetchHttpClient, HttpRouter } from "effect/http";
import { MediaRpc } from "../../../../../apps/server/src/modules/media-rpc/main";
import { serveMediaFixture, setupMediaFixture } from "../media-server";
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
const failures = {
  outage: {
    response: () => new Response(null, { status: 503 }),
    reason: "provider-rejection",
    status: 503,
  },
  "not-found": { response: () => new Response(null, { status: 404 }) },
  auth: {
    response: () => new Response(null, { status: 401 }),
    reason: "provider-rejection",
    status: 401,
  },
  invalid: {
    response: () => Response.json({ id: "private-payload" }),
    reason: "invalid-response",
    status: undefined,
  },
} as const;
type Failure = keyof typeof failures;
type Outcome = "leave" | "shared" | Failure;

function titlePayload(title: Title) {
  return title.kind === "movie" ? { id, title: title.name } : { id, name: title.name };
}

interface TitleUpstreamInput {
  title: Title;
  outcome: Outcome;
}

function titleUpstream(input: TitleUpstreamInput) {
  const { title, outcome } = input;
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
          if (events.starts > 1) return Response.json(titlePayload(title));
          if (outcome !== "leave" && outcome !== "shared") return failures[outcome].response();
          return new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(encode.encode("{"));
                complete = () => {
                  controller.enqueue(encode.encode(JSON.stringify(titlePayload(title)).slice(1)));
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

interface WaitForInput {
  view: Bun.WebView;
  expression: string;
}

async function waitFor(input: WaitForInput) {
  const { view, expression } = input;
  const deadline = performance.now() + 2500;
  while (performance.now() < deadline) {
    if (await view.evaluate(`Boolean(${expression})`)) return;
    await Bun.sleep(10);
  }
  throw new Error(`Timed out waiting for ${expression}`);
}

interface PassRecoveryIntervalInput {
  view: Bun.WebView;
  clock?: "resume" | "pause";
}

async function passRecoveryInterval(input: PassRecoveryIntervalInput) {
  const { view, clock = "resume" } = input;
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
    if (clock === "resume") await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance" });
  }
}

interface FitsRouteInput {
  title: Title;
  container?: string;
}

function fitsRoute(input: FitsRouteInput) {
  const { title, container = "main" } = input;
  return `document.querySelector('${container} ${title.detail}')?.textContent === ${JSON.stringify(title.name)}`;
}

interface InspectErrorsInput {
  view: Bun.WebView;
  retry: string;
}

function inspectErrors(input: InspectErrorsInput) {
  const { view, retry } = input;
  return view.evaluate(`(() => {
    const selector = '[data-nav-id=${retry}]';
    const probe = { seen: Boolean(document.querySelector(selector)) };
    new MutationObserver(() => { probe.seen ||= Boolean(document.querySelector(selector)); })
      .observe(document.body, { childList: true, subtree: true });
    window.detailErrorProbe = probe;
  })()`);
}

interface DetailCheckInput<O> {
  view: Bun.WebView;
  title: Title;
  upstream: ReturnType<typeof titleUpstream>;
  outcome: O;
}

async function assertLeaving(input: DetailCheckInput<"leave" | "shared">) {
  const { view, title, outcome, upstream } = input;
  const loading = `[aria-label="${title.loading}"]`;
  await Promise.all([
    upstream.started,
    waitFor({ view, expression: `document.querySelector('main ${loading}')` }),
  ]);
  if (outcome === "shared")
    await waitFor({ view, expression: `document.querySelector('#detail-observer ${loading}')` });
  await inspectErrors({ view, retry: title.retry });
  const leaving = performance.now();
  await view.evaluate("document.querySelector('[data-nav-id=detail-back]').click()");
  await waitFor({
    view,
    expression: `document.querySelector('#home-heading') && !document.querySelector('main ${loading}')`,
  });
  if (outcome === "shared") {
    upstream.complete();
    await waitFor({ view, expression: fitsRoute({ title, container: "#detail-observer" }) });
    expect(upstream.events).toEqual({ starts: 1, disconnects: 0 });
    expect(await view.evaluate("window.detailErrorProbe.seen")).toBe(false);
    return {};
  }

  const disconnected = await Promise.race([upstream.disconnected, Bun.sleep(1500)]);
  if (disconnected === undefined) throw new Error("Navigation did not close the upstream body");
  await passRecoveryInterval({ view });
  expect(upstream.events).toEqual({ starts: 1, disconnects: 1 });
  expect(await view.evaluate("window.detailErrorProbe.seen")).toBe(false);
  await view.evaluate("history.back()");
  await waitFor({ view, expression: fitsRoute({ title }) });
  expect(upstream.events).toEqual({ starts: 2, disconnects: 1 });
  return { disconnectMs: disconnected - leaving };
}

async function returnToDetailViaHome(view: Bun.WebView) {
  await view.evaluate("document.querySelector('[data-nav-id=detail-back]').click()");
  await waitFor({ view, expression: "document.querySelector('#home-heading')" });
  await view.evaluate("history.back()");
}

async function assertFailure(input: DetailCheckInput<Failure>) {
  const { view, title, outcome, upstream } = input;
  if (title.kind === "movie" && outcome === "not-found") return assertMissingMovie(input);
  const retry = `document.querySelector('[data-nav-id=${title.retry}]')`;
  await waitFor({ view, expression: retry });
  expect(upstream.events.starts).toBe(1);
  await passRecoveryInterval({ view });
  if (outcome !== "outage") {
    expect(upstream.events.starts).toBe(1);
    await returnToDetailViaHome(view);
    await waitFor({ view, expression: retry });
    await passRecoveryInterval({ view });
    expect(upstream.events.starts).toBe(1);
    await view.evaluate(`${retry}.click()`);
  }
  await waitFor({ view, expression: fitsRoute({ title }) });
  expect(upstream.events.starts).toBe(2);
}

async function assertMissingMovie(input: Omit<DetailCheckInput<Failure>, "outcome">) {
  const { view, title, upstream } = input;
  const missing = "document.querySelector('main h1')?.textContent === 'Movie not found'";
  await waitFor({ view, expression: missing });
  await passRecoveryInterval({ view, clock: "pause" });
  expect(upstream.events.starts).toBe(1);
  await returnToDetailViaHome(view);
  await waitFor({ view, expression: missing });
  expect(
    await view.evaluate(`document.querySelector('[data-nav-id=${title.retry}]') === null`),
  ).toBe(true);
  expect(upstream.events.starts).toBe(1);
}

export const scenarios = titles.flatMap((title) =>
  (["leave", "shared", "outage", "not-found", "auth", "invalid"] as const).map(
    (outcome): BrowserScenario => ({
      name: `detail-${title.kind}-${outcome}`,
      source: "apps/tv/src/testing/navigation.browser.tsx",
      setup(input) {
        const { fileUrl, artifacts } = input;
        return setupMediaFixture((resources) => {
          const upstream = titleUpstream({ title, outcome });
          resources.defer(upstream.stop);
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
          resources.defer(rpc.dispose);
          const fixture = serveMediaFixture({ fileUrl, respond: rpc.handler });
          resources.defer(fixture.stop);
          const url = new URL(fixture.url);
          url.searchParams.set("route", `/${title.route}/${id}`);
          if (outcome === "shared") url.searchParams.set(`observe-${title.kind}`, String(id));
          return {
            url: url.href,
            async run(view) {
              const timing =
                outcome === "leave" || outcome === "shared"
                  ? await assertLeaving({ view, title, outcome, upstream })
                  : await assertFailure({ view, title, outcome, upstream });
              if (outcome === "leave" || outcome === "shared" || outcome === "not-found") {
                expect(warnings).toEqual([]);
              } else {
                const { reason, status } = failures[outcome];
                expect(warnings).toEqual([
                  [
                    `${title.rpc} unavailable`,
                    status === undefined ? { reason } : { reason, status },
                  ],
                ]);
              }
              await Bun.write(
                `${artifacts}/detail-cancellation.json`,
                JSON.stringify({ ...upstream.events, ...timing, warnings }, null, 2),
              );
            },
          };
        });
      },
    }),
  ),
);
