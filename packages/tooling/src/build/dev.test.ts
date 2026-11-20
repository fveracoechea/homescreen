import { expect, test } from "bun:test";
import { startDev } from "./dev";

test("dev serves the built app on loopback and refuses unrelated files", async () => {
  const server = startDev(0);
  try {
    const response = await fetch(server.url);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Homescreen desktop preview");
    expect((await fetch(new URL("main.js", server.url))).headers.get("content-type")).toContain(
      "javascript",
    );
    expect((await fetch(new URL("styles.css", server.url))).status).toBe(200);
    expect((await fetch(new URL("package.json", server.url))).status).toBe(404);
    expect((await fetch(new URL("media/catalog", server.url))).status).toBe(404);
  } finally {
    await server.stop(true);
  }
});

test("one dev listener serves the live UI and Hono API without exposing keys or accepting cross-origin reads", async () => {
  const previous = { token: process.env.TMDB_API_ACCESS_TOKEN, key: process.env.TMDB_API_KEY };
  process.env.TMDB_API_ACCESS_TOKEN = "synthetic-server-token-canary";
  process.env.TMDB_API_KEY = "synthetic-server-key-canary";
  const server = startDev(0);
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
  } finally {
    await server.stop(true);
    if (previous.token === undefined) delete process.env.TMDB_API_ACCESS_TOKEN;
    else process.env.TMDB_API_ACCESS_TOKEN = previous.token;
    if (previous.key === undefined) delete process.env.TMDB_API_KEY;
    else process.env.TMDB_API_KEY = previous.key;
  }
});
