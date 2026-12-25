import { expect, spyOn, test } from "bun:test";
import { mediaHttp, readRpcSuccess, rpcRequest, sendHttp } from "./media-http.test-helper";

const request = mediaHttp();
const titleId = 103;
const moviePath = `/3/movie/${titleId}`;
const videos = JSON.stringify({
  results: [
    {
      key: "AbCdEfGhI_1",
      name: "Fixture trailer",
      type: "Trailer",
      site: "YouTube",
      official: true,
    },
  ],
});

interface PostInput {
  tag: "Discovery" | "Film";
  signal?: AbortSignal;
}

function post(input: PostInput) {
  const { tag, signal } = input;
  const payload =
    tag === "Film" ? { id: String(titleId) } : { section: "trailers", category: "popular" };
  return request("/media/rpc", rpcRequest({ tag, payload, signal }));
}

test.each([
  { name: "keeps the shared video request when Discovery disconnects", cancelFilm: false },
  { name: "aborts the shared HTTP body when both clients disconnect", cancelFilm: true },
])(
  "$name",
  async ({ cancelFilm }) => {
    const stream = Promise.withResolvers<ReadableStreamDefaultController<string>>();
    const filmStarted = Promise.withResolvers<void>();
    const disconnected = Promise.withResolvers<true>();
    let starts = 0;
    const upstream = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        switch (new URL(request.url).pathname) {
          case "/3/movie/popular":
            return Response.json({ results: [{ id: titleId, title: "Fixture film" }] });
          case moviePath:
            filmStarted.resolve();
            return Response.json({ id: titleId, title: "Fixture film" });
          case `${moviePath}/credits`:
            return Response.json({ cast: [], crew: [] });
          case `${moviePath}/watch/providers`:
            return Response.json({ results: {} });
          case `${moviePath}/release_dates`:
            return Response.json({ results: [] });
          case `${moviePath}/videos`:
            starts += 1;
            if (starts > 1) return new Response(videos);
            return new Response(
              new ReadableStream<string>({
                start(controller) {
                  controller.enqueue(videos.slice(0, 1));
                  stream.resolve(controller);
                },
                cancel() {
                  disconnected.resolve(true);
                },
              }),
            );
          default:
            return new Response(null, { status: 404 });
        }
      },
    });
    const fetch = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(
        (input: string | URL | Request, init?: RequestInit) => {
          const url = new URL(input instanceof Request ? input.url : input);
          return sendHttp({ url: new URL(`${url.pathname}${url.search}`, upstream.url), init });
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const discovery = new AbortController();
    const detail = new AbortController();
    const cancelled = post({ tag: "Discovery", signal: discovery.signal }).catch(
      (error: unknown) => error,
    );
    try {
      const body = await stream.promise;
      const film = post({ tag: "Film", signal: detail.signal }).catch((error: unknown) => error);
      await filmStarted.promise;
      discovery.abort();
      expect(await cancelled).toHaveProperty("name", "AbortError");
      if (cancelFilm) {
        detail.abort();
        expect(await film).toHaveProperty("name", "AbortError");
        expect(await Promise.race([disconnected.promise, Bun.sleep(1_000)])).toBe(true);
        expect(starts).toBe(1);
        expect(await readRpcSuccess(await post({ tag: "Film" }))).toMatchObject({
          film: { id: titleId },
        });
        expect(starts).toBe(2);
      } else {
        body.enqueue(videos.slice(1));
        body.close();
        const response = await film;
        if (!(response instanceof Response)) throw response;
        expect(await readRpcSuccess(response)).toMatchObject({
          film: { id: titleId, trailers: [{ key: "AbCdEfGhI_1", name: "Fixture trailer" }] },
        });
        expect(starts).toBe(1);
      }
    } finally {
      discovery.abort();
      detail.abort();
      fetch.mockRestore();
      await upstream.stop(true);
    }
  },
  2_000,
);
