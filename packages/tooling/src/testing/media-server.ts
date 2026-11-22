import { mediaResponse } from "@homescreen/tv/testing/media-fixtures";

export function serveMediaFixture(fileUrl: string) {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      if (/^\/media\/(discovery|movies\/|tv\/)/.test(url.pathname)) return mediaResponse(request);
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      if (/^\/media\/[a-f0-9]+\.(jpg|png)$/.test(path))
        return new Response(Bun.file(new URL(`./data${path}`, import.meta.url)));
      if (["/index.html", "/main.js", "/styles.css"].includes(path))
        return new Response(Bun.file(new URL(`.${path}`, fileUrl)));
      return new Response("Not found", { status: 404 });
    },
  });
  return {
    url: server.url.href,
    stop() {
      server.stop(true).catch(() => {});
    },
  };
}
