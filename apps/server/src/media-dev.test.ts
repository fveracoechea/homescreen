import { expect, test } from "bun:test";
import { startMediaDev } from "./media-dev";

test("the movie development listener reports offline mode without exposing household routes or files", async () => {
  const server = startMediaDev(0);
  try {
    expect(await (await fetch(new URL("media/config", server.url))).json()).toEqual({
      live: false,
    });
    for (const path of ["/", "/.env", "/status/primary", "/health", "/media/catalog"])
      expect((await fetch(new URL(path, server.url))).status).toBe(404);
    expect(
      (
        await fetch(new URL("media/config", server.url), {
          headers: { origin: "https://evil.example" },
        })
      ).status,
    ).toBe(403);
    expect((await fetch(new URL("media/config", server.url), { method: "POST" })).status).toBe(405);
  } finally {
    await server.stop(true);
  }
});

test("partial TMDB configuration fails before opening the movie listener", () => {
  const previous = process.env.TMDB_API_KEY;
  process.env.TMDB_API_KEY = "synthetic-partial-key";
  try {
    expect(() => startMediaDev(0)).toThrow("TMDB_API_ACCESS_TOKEN");
  } finally {
    if (previous === undefined) delete process.env.TMDB_API_KEY;
    else process.env.TMDB_API_KEY = previous;
  }
});
