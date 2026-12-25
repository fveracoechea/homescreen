import { expect, spyOn, test } from "bun:test";
import { mediaHttp, sendHttp } from "./media-http.test-helper";

const request = mediaHttp({ zip: "02139" });

test.each([
  {
    tag: "Discovery",
    payload: { section: "popular", category: "theaters" },
    upstreamPath: "/3/movie/now_playing",
    error: "MediaUnavailable",
  },
  {
    tag: "Weather",
    payload: {},
    upstreamPath: "/v1/search",
    error: "WeatherUnavailable",
  },
  {
    tag: "Weather",
    payload: {},
    upstreamPath: "/v1/forecast",
    error: "WeatherUnavailable",
  },
])("$upstreamPath disconnects an unread error body when the RPC fails", async (scenario) => {
  const disconnected = Promise.withResolvers<true>();
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === "/v1/search" && scenario.upstreamPath === "/v1/forecast") {
        return Response.json({ results: [{ postcodes: ["02139"], latitude: 42, longitude: -71 }] });
      }
      if (pathname !== scenario.upstreamPath) return new Response(null, { status: 404 });
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("private upstream body"));
          },
          cancel() {
            disconnected.resolve(true);
          },
        }),
        { status: 503 },
      );
    },
  });
  const signals: AbortSignal[] = [];
  const fetch = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      (input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : input);
        if (url.pathname === scenario.upstreamPath && init?.signal) signals.push(init.signal);
        return sendHttp({ url: new URL(`${url.pathname}${url.search}`, upstream.url), init });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    const response = await request("/media/rpc", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        _tag: "Request",
        id: 0,
        tag: scenario.tag,
        payload: scenario.payload,
        headers: [],
      }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      {
        _tag: "Exit",
        requestId: 0,
        exit: {
          _tag: "Failure",
          cause: [{ _tag: "Fail", error: { _tag: scenario.error } }],
        },
      },
    ]);
    expect(signals.map(({ aborted }) => aborted)).toEqual([true]);
    expect(await Promise.race([disconnected.promise, Bun.sleep(1_000)])).toBe(true);
  } finally {
    fetch.mockRestore();
    await upstream.stop(true);
  }
});
