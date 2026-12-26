import { mediaResponse } from "@homescreen/tv/testing/media-fixtures";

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
  wallpaper?: (request: Request) => Response | Promise<Response>;
}

export function fixtureWallpaper(request: Request) {
  const { pathname } = new URL(request.url);
  if (request.method !== "GET" || !/^\/wallpapers\/[a-f0-9]{16}\.webp$/.test(pathname))
    return new Response(null, { status: 404 });
  const file = Bun.file(`apps/server/src/modules/wallpapers/photos/${pathname.slice(12)}`);
  if (!file.size) return new Response(null, { status: 404 });
  return new Response(file, {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}

export function serveMediaFixture(input: ServeInput) {
  const { fileUrl, respond = mediaResponse, wallpaper = fixtureWallpaper } = input;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/media/rpc") return respond(request);
      if (url.pathname.startsWith("/wallpapers/")) return wallpaper(request);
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
    stop: () => server.stop(true),
  };
}

export async function setupMediaFixture<A>(setup: (resources: AsyncDisposableStack) => A) {
  await using rollback = new AsyncDisposableStack();
  const fixture = setup(rollback);
  const resources = rollback.move();
  return { ...fixture, stop: () => resources.disposeAsync() };
}
