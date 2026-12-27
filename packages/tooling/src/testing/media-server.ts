import { mediaResponse } from "@homescreen/tv/testing/media-fixtures";
import { HttpRouter } from "effect/http";
import { Wallpapers } from "../../../../apps/server/src/modules/wallpapers/main";

export function withLocalFilmFixtureImages(html: string) {
  return html.replace(
    "<head>",
    String.raw`<head><script>(() => {
      const local = value => typeof value === "string"
        ? value.replace(/https:\/\/image\.tmdb\.org\/t\/p\/[^/]+\/([a-f0-9]{16}\.(?:jpg|png|webp))\b/g, (_, name) => "/media/" + name)
        : value;
      const setAttribute = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function (name, value) {
        if ((this instanceof HTMLImageElement || this instanceof HTMLSourceElement)
            && /^src(set)?$/i.test(name)) value = local(value);
        return setAttribute.call(this, name, value);
      };
    })()</script>`,
  );
}

interface FixtureMediaInput {
  path: string;
  fileUrl: string;
}

export async function fixtureMedia(input: FixtureMediaInput) {
  const { path, fileUrl } = input;
  if (!/^\/media\/[a-f0-9]+\.(jpg|png|webp|svg)$/.test(path)) return;
  const fixture = Bun.file(new URL(`./data${path}`, import.meta.url));
  if (await fixture.exists()) return new Response(fixture);
  const asset = Bun.file(new URL(`.${path}`, fileUrl));
  if (await asset.exists()) return new Response(asset);
}

interface ServeInput {
  fileUrl: string;
  respond?: (request: Request) => Promise<Response>;
  beforeWallpaper?: (request: Request) => Promise<void>;
}

export function serveMediaFixture(input: ServeInput) {
  const { fileUrl, respond = mediaResponse, beforeWallpaper } = input;
  const wallpapers = HttpRouter.toWebHandler(Wallpapers.layer, { disableLogger: true });
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/media/rpc") return respond(request);
      if (url.pathname.startsWith("/wallpapers/")) {
        await beforeWallpaper?.(request);
        return wallpapers.handler(request);
      }
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      const media = await fixtureMedia({ path, fileUrl });
      if (media) return media;
      if (path === "/index.html")
        return new Response(withLocalFilmFixtureImages(await Bun.file(new URL(fileUrl)).text()), {
          headers: { "content-type": "text/html" },
        });
      if (path === "/main.js" || path === "/styles.css")
        return new Response(Bun.file(new URL(`.${path}`, fileUrl)));
      return new Response("Not found", { status: 404 });
    },
  });
  return {
    url: server.url.href,
    stop: async () => {
      await server.stop(true);
      await wallpapers.dispose();
    },
  };
}

export async function setupMediaFixture<A>(setup: (resources: AsyncDisposableStack) => A) {
  await using rollback = new AsyncDisposableStack();
  const fixture = setup(rollback);
  const resources = rollback.move();
  return { ...fixture, stop: () => resources.disposeAsync() };
}
