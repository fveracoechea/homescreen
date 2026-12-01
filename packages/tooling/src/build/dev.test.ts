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
