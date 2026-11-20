import { expect, test } from "bun:test";
import { mediaApp } from "./media";
import { MediaCatalog } from "./modules/media-catalog/main";

test("the actual movie route tree validates query and IDs before upstream work and sanitizes failures", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls += 1;
      return new Response("private-upstream-secret", { status: 401 });
    },
  });
  try {
    const bindings = {
      media: MediaCatalog.create({ token: "synthetic-token", origin: upstream.url.origin }),
    };
    for (const path of [
      "/media/catalog?category=evil",
      "/media/catalog?api_key=secret",
      "/media/movies/0",
      "/media/movies/11?region=XX",
      "/media/discovery?section=popular&category=today",
      "/media/discovery?section=trending&category=today&api_key=secret",
      "/media/discovery?section=popular&category=rent&region=XX",
    ])
      expect((await mediaApp.request(path, {}, bindings)).status).toBe(400);
    expect(calls).toBe(0);
    expect((await mediaApp.request("/media/catalog", { method: "POST" }, bindings)).status).toBe(
      404,
    );
    const failed = await mediaApp.request("/media/catalog?category=trending", {}, bindings);
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ error: "Movie data is unavailable" });
    expect(calls).toBe(1);
  } finally {
    await upstream.stop(true);
  }
});
