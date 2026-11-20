import { expect, test } from "bun:test";
import { startDev } from "./dev";
import { startMediaDev } from "@homescreen/server/media-dev";

test("dev serves localhost and numeric loopback while rejecting foreign hosts and origins", async () => {
  const media = startMediaDev(0);
  const server = startDev(0, media.port);
  const localhost = new URL(server.url);
  localhost.hostname = "localhost";
  try {
    const response = await fetch(localhost);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Homescreen desktop preview");
    expect((await fetch(new URL("main.js", server.url))).headers.get("content-type")).toContain(
      "javascript",
    );
    expect((await fetch(new URL("styles.css", server.url))).status).toBe(200);
    expect((await fetch(new URL("package.json", server.url))).status).toBe(404);
    expect((await fetch(new URL("media/catalog", server.url))).status).toBe(404);
    for (const origin of [server.url, localhost]) {
      const config = new URL("media/config", origin);
      expect((await fetch(config)).status).toBe(200);
      expect((await fetch(config, { headers: { origin: origin.origin } })).status).toBe(200);
      expect((await fetch(config, { headers: { origin: "https://evil.example" } })).status).toBe(
        403,
      );
    }
    expect(
      (await fetch(new URL("media/config", localhost), { headers: { origin: server.url.origin } }))
        .status,
    ).toBe(403);
    for (const host of ["evil.example", "localhost.evil.example", "localhost:1"]) {
      expect((await fetch(new URL("media/config", server.url), { headers: { host } })).status).toBe(
        403,
      );
    }
  } finally {
    await server.stop(true);
    await media.stop(true);
  }
});

test("separate UI and movie listeners preserve same-origin reads without exposing keys or forwarding caller authority", async () => {
  const previous = { token: process.env.TMDB_API_ACCESS_TOKEN, key: process.env.TMDB_API_KEY };
  process.env.TMDB_API_ACCESS_TOKEN = "synthetic-server-token-canary";
  process.env.TMDB_API_KEY = "synthetic-server-key-canary";
  const media = startMediaDev(0);
  const server = startDev(0, media.port);
  try {
    const response = await fetch(server.url);
    const html = await response.text();
    expect(html).toContain('<meta name="homescreen-media" content="live"');
    expect(html).not.toContain("synthetic-server-token-canary");
    const javascript = await (await fetch(new URL("main.js", server.url))).text();
    expect(javascript).not.toContain("synthetic-server-token-canary");
    expect(javascript).not.toContain("synthetic-server-key-canary");
    expect((await fetch(new URL("media/movies/0", server.url))).status).toBe(400);
    expect(
      (
        await fetch(new URL("media/catalog", server.url), {
          headers: { origin: "https://evil.example" },
        })
      ).status,
    ).toBe(403);
    expect((await fetch(new URL("media/catalog", server.url), { method: "POST" })).status).toBe(
      405,
    );
    expect((await fetch(new URL(".env", server.url))).status).toBe(404);
    expect((await fetch(new URL("status/primary", server.url))).status).toBe(404);
    expect((await fetch(new URL("media/config", server.url))).headers.get("cache-control")).toBe(
      "no-store",
    );
    await media.stop(true);
    expect((await fetch(server.url)).status).toBe(503);
  } finally {
    await server.stop(true);
    await media.stop(true);
    if (previous.token === undefined) delete process.env.TMDB_API_ACCESS_TOKEN;
    else process.env.TMDB_API_ACCESS_TOKEN = previous.token;
    if (previous.key === undefined) delete process.env.TMDB_API_KEY;
    else process.env.TMDB_API_KEY = previous.key;
  }
});
