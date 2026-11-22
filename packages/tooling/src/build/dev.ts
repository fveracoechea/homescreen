import { buildDesktop } from "./build";
import { StaticMedia } from "./static-media";
import { DevelopmentConfig } from "@homescreen/contracts/media-catalog/schemas";
import { createMediaProxy } from "./media-proxy";
import { z } from "zod";

export function startDev(port = 3001, mediaPort = 3002) {
  z.int().min(0).max(65535).parse(port);
  const movie = createMediaProxy(mediaPort);
  const server: Bun.Server<undefined> = Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(request): Promise<Response> {
      const url = new URL(request.url);
      const path = url.pathname;
      const origins = [server.url.origin, `http://localhost:${server.url.port}`];
      if (
        !origins.includes(url.origin) ||
        (request.headers.has("origin") && request.headers.get("origin") !== url.origin)
      )
        return new Response("Request denied", { status: 403 });
      if (request.method !== "GET" || request.body)
        return new Response("Method not allowed", { status: 405 });
      if (/^\/media\/(config$|catalog$|discovery$|(?:movies|tv)(?:\/|$))/.test(path))
        return movie(path + url.search, request.signal);
      if (path === "/" || path === "/index.html") {
        const config = await movie("/media/config", request.signal);
        if (!config.ok)
          return new Response("Movie server is unavailable. Reload after it starts.", {
            status: 503,
          });
        const { live } = DevelopmentConfig.parse(await config.json());
        await buildDesktop();
        const html = await Bun.file("apps/tv/dist/index.html").text();
        return new Response(
          live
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
  const server = startDev(
    Number(process.env.PORT ?? "3001"),
    Number(process.env.MEDIA_PORT ?? "3002"),
  );
  console.log(`Desktop preview: ${server.url.href}. Reload the page to rebuild source changes.`);
}
