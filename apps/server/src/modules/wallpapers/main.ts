import { Effect } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/http";
import { assets } from "./assets.generated";

const notFound = HttpServerResponse.empty({
  status: 404,
  headers: { "cache-control": "no-store" },
});

const layer = HttpRouter.add(
  "GET",
  "/wallpapers/:file",
  Effect.fnUntraced(function* (request) {
    const { file } = yield* HttpRouter.params;
    const path = file && assets.get(file);
    if (request.method !== "GET" || !path) return notFound;

    const photo = Bun.file(path);
    return HttpServerResponse.raw(photo, {
      contentType: "image/webp",
      contentLength: photo.size,
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    });
  }),
);

export const Wallpapers = { layer };
