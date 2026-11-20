import { z } from "zod";
import { developmentConfig } from "@homescreen/contracts/media-catalog/schemas";
import { mediaApp } from "./media";
import { MediaCatalog } from "./modules/media-catalog/main";
import { createTmdbEnv } from "./tmdb-env.server";

export function startMediaDev(port = 3002) {
  z.int().min(0).max(65535).parse(port);
  const configured =
    process.env.TMDB_API_ACCESS_TOKEN !== undefined || process.env.TMDB_API_KEY !== undefined;
  const media = configured
    ? MediaCatalog.create({ token: createTmdbEnv().TMDB_API_ACCESS_TOKEN })
    : undefined;
  const server: Bun.Server<undefined> = Bun.serve({
    hostname: "127.0.0.1",
    port,
    maxRequestBodySize: 0,
    async fetch(request): Promise<Response> {
      const url = new URL(request.url);
      if (
        url.origin !== server.url.origin ||
        (request.headers.has("origin") && request.headers.get("origin") !== server.url.origin)
      )
        return new Response("Request denied", { status: 403 });
      if (request.method !== "GET" || request.body)
        return new Response("Method not allowed", { status: 405 });
      if (url.pathname === "/media/config" && !url.search)
        return Response.json(developmentConfig.parse({ live: Boolean(media) }), {
          headers: { "cache-control": "no-store" },
        });
      if (!media) return new Response("Not found", { status: 404 });
      const response = await mediaApp.fetch(request, { media });
      response.headers.set("cache-control", "no-store");
      response.headers.set("x-content-type-options", "nosniff");
      return response;
    },
  });
  return server;
}

if (import.meta.main) {
  const server = startMediaDev(Number(process.env.MEDIA_PORT ?? "3002"));
  console.log(`Movie API: ${server.url.href}`);
}
