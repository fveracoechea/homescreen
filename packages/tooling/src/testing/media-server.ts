import { mediaResponse } from "@homescreen/tv/testing/media-fixtures";

export async function fixtureMedia(path: string, fileUrl: string) {
  if (!/^\/media\/[a-f0-9]+\.(jpg|png|webp|svg)$/.test(path)) return;
  const fixture = Bun.file(new URL(`./data${path}`, import.meta.url));
  if (await fixture.exists()) return new Response(fixture);
  const asset = Bun.file(new URL(`.${path}`, fileUrl));
  if (await asset.exists()) return new Response(asset);
}

export function serveMediaFixture(fileUrl: string) {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (/^\/media\/(discovery$|rpc$|weather$|movies\/|tv\/)/.test(url.pathname))
        return mediaResponse(request);
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      const media = await fixtureMedia(path, fileUrl);
      if (media) return media;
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
