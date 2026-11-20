import { hc } from "hono/client";
import type { MediaAppType } from "@homescreen/server/rpc";
import { useQuery, queryOptions } from "@tanstack/preact-query";
import {
  catalogOutput,
  catalogQuery,
  filmOutput,
  filmQuery,
  filmParams,
} from "@homescreen/contracts/media-catalog/schemas";
import type { z } from "zod";
import { transport } from "./transport";

const client = hc<MediaAppType>("/", { fetch: transport });
export type LiveFilmDetails = z.output<typeof filmOutput>;
export type LiveMovieCard = z.output<typeof catalogOutput>["items"][number];
function enabled() {
  return (
    typeof document !== "undefined" &&
    document.querySelector('meta[name="homescreen-media"]')?.getAttribute("content") === "live"
  );
}
interface CatalogInput {
  category: z.input<typeof catalogQuery>["category"];
}
interface FilmInput {
  id?: string | undefined;
  region?: string | undefined;
}

function catalog(input: CatalogInput) {
  const query = catalogQuery.parse(input);
  return queryOptions({
    queryKey: ["live-media", "catalog", query],
    queryFn: async ({ signal }) => {
      const response = await client.media.catalog.$get({ query }, { init: { signal } });
      return catalogOutput.parse(await response.json());
    },
    enabled: enabled(),
    staleTime: 120000,
    retry: false,
  });
}
function film(input: FilmInput) {
  const { id, region = "US" } = input;
  return queryOptions({
    queryKey: ["live-media", "film", id, region],
    queryFn: async ({ signal }) => {
      const parsed = filmParams.parse({ id });
      const query = filmQuery.parse({ region });
      const response = await client.media.movies[":id"].$get(
        { param: parsed, query },
        { init: { signal } },
      );
      return filmOutput.parse(await response.json());
    },
    enabled: enabled(),
    staleTime: 120000,
    retry: false,
  });
}
function useCatalog(input: CatalogInput) {
  return useQuery(catalog(input));
}
function useFilm(input: FilmInput) {
  return useQuery(film(input));
}

export const MediaCatalog = { enabled, catalog, film, useCatalog, useFilm };
