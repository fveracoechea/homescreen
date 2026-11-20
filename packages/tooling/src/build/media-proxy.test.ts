import { expect, test } from "bun:test";
import { createMediaProxy } from "./media-proxy";

test("the development proxy fixes GET authority, strips headers, preserves validation failures and bounds bodies", async () => {
  const requests: Request[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      requests.push(request);
      const path = new URL(request.url).pathname;
      if (path.endsWith("/redirect")) return Response.redirect("https://evil.example");
      if (path.endsWith("/huge")) return new Response("x".repeat(262145));
      return Response.json(
        { error: "Invalid film" },
        { status: 400, headers: { "set-cookie": "private=value" } },
      );
    },
  });
  const read = createMediaProxy(Number(server.url.port));
  const signal = new AbortController().signal;
  try {
    const response = await read("/media/movies/0?region=GB", signal);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid film" });
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(requests[0]?.method).toBe("GET");
    expect(requests[0]?.headers.has("authorization")).toBe(false);
    expect(requests[0]?.headers.has("cookie")).toBe(false);
    expect(new URL(requests[0]?.url ?? server.url).search).toBe("?region=GB");
    expect(
      await read("https://evil.example/media/config", signal).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(
      await read("/actions/synthetic-press", signal).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    for (const path of ["/media/movies/huge", "/media/movies/redirect"])
      expect((await read(path, signal)).status).toBe(503);
    expect((await read("/media/config", AbortSignal.abort())).status).toBe(503);
    expect(requests).toHaveLength(3);
  } finally {
    await server.stop(true);
  }
});
