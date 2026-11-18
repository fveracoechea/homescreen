import { buildDesktop } from "./build";
import { StaticMedia } from "./static-media";

export function startDev(port = 3001) {
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/" || path === "/index.html") {
        await buildDesktop();
        return new Response(Bun.file("apps/tv/dist/index.html"), {
          headers: { "Cache-Control": "no-store" },
        });
      }
      if (path === "/main.js" || path === "/styles.css")
        return new Response(Bun.file(`apps/tv/dist${path}`), {
          headers: { "Cache-Control": "no-store" },
        });
      return StaticMedia.response(path) ?? new Response("Not found", { status: 404 });
    },
  });
}

if (import.meta.main) {
  const server = startDev(Number(process.env.PORT ?? "3001"));
  console.log(`Desktop preview: ${server.url.href}. Reload the page to rebuild source changes.`);
}
