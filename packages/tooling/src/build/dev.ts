import { buildDesktop } from "./build";
import { StaticMedia } from "./static-media";
import { mediaApp } from "@homescreen/server/media";
import { MediaCatalog } from "@homescreen/server/media-catalog";
import { createTmdbEnv } from "@homescreen/server/tmdb-env";

export function startDev(port = 3001) {
  const hasCredentials =
    process.env.TMDB_API_ACCESS_TOKEN !== undefined || process.env.TMDB_API_KEY !== undefined;
  const media = hasCredentials
    ? MediaCatalog.create({ token: createTmdbEnv().TMDB_API_ACCESS_TOKEN })
    : undefined;
  const server: Bun.Server<undefined> = Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(request): Promise<Response> {
      const path = new URL(request.url).pathname;
      if (media) {
        const origin = server.url.origin;
        if (
          new URL(request.url).origin !== origin ||
          (request.headers.has("origin") && request.headers.get("origin") !== origin)
        )
          return new Response("Request denied", { status: 403 });
        if (request.method !== "GET" || request.body)
          return new Response("Method not allowed", { status: 405 });
        if (/^\/media\/(catalog|movies(?:\/|$))/.test(path)) {
          const response = await mediaApp.fetch(request, { media });
          response.headers.set("cache-control", "no-store");
          return response;
        }
      }
      if (path === "/" || path === "/index.html") {
        await buildDesktop();
        const html = await Bun.file("apps/tv/dist/index.html").text();
        return new Response(
          media
            ? html.replace("</head>", '<meta name="homescreen-media" content="live" /></head>')
            : html,
          {
            headers: { "Cache-Control": "no-store", "content-type": "text/html; charset=utf-8" },
          },
        );
      }
      if (path === "/main.js" || path === "/styles.css")
        return new Response(Bun.file(`apps/tv/dist${path}`), {
          headers: { "Cache-Control": "no-store" },
        });
      return StaticMedia.response(path) ?? new Response("Not found", { status: 404 });
    },
  });
  return server;
}

if (import.meta.main) {
  const server = startDev(Number(process.env.PORT ?? "3001"));
  console.log(`Desktop preview: ${server.url.href}. Reload the page to rebuild source changes.`);
}
