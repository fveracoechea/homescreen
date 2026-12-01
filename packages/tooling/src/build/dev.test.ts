import { expect, test } from "bun:test";
import { startDev } from "./dev";

test("the TV dev origin can read media without exposing the API to other origins", async () => {
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const { pathname, search } = new URL(request.url);
      return Response.json({ path: pathname + search });
    },
  });
  try {
    const preview = await startDev(0, upstream.port);
    try {
      const url = new URL("/media/discovery?region=US", preview.url);
      const response = await fetch(url);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toEqual({ path: "/media/discovery?region=US" });

      const foreign = await fetch(url, { headers: { origin: "http://localhost:1234" } });
      expect(foreign.status).toBe(403);
      await foreign.body?.cancel();

      const post = await fetch(url, { method: "POST" });
      expect(post.status).toBe(405);
      await post.body?.cancel();
    } finally {
      await preview.stop();
    }
  } finally {
    await upstream.stop(true);
  }
});

test("the local preview forwards only admitted RPC posts to its media server", async () => {
  const calls: string[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      calls.push(await request.text());
      expect(request.method).toBe("POST");
      expect(request.headers.get("content-type")).toBe("application/json");
      expect(request.headers.has("authorization")).toBe(false);
      return Response.json({ ok: true });
    },
  });
  try {
    const preview = await startDev(0, upstream.port);
    try {
      const url = new URL("/media/rpc", preview.url);
      const init = {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "never forward" },
        body: "{}",
      };
      const response = await fetch(url, init);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
      expect((await fetch(url)).status).toBe(405);
      expect((await fetch(url, { ...init, body: "x".repeat(4097) })).status).toBe(413);
      expect(
        (
          await fetch(url, {
            ...init,
            headers: { ...init.headers, origin: "http://foreign.test" },
          })
        ).status,
      ).toBe(403);
      expect(calls).toEqual(["{}"]);
    } finally {
      await preview.stop();
    }
  } finally {
    await upstream.stop(true);
  }
});
