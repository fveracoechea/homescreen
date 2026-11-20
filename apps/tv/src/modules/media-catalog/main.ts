import { hc } from "hono/client";
import type { MediaAppType } from "@homescreen/server/rpc";
import { useQuery, queryOptions } from "@tanstack/preact-query";
import {
  catalogOutput,
  catalogQuery,
  filmOutput,
  filmQuery,
  filmParams,
  discoveryQuery,
  discoveryOutput,
} from "@homescreen/contracts/media-catalog/schemas";
import type { z } from "zod";
import { transport } from "./transport";

const client = hc<MediaAppType>("/", { fetch: transport });
export type LiveFilmDetails = z.output<typeof filmOutput>;
export type LiveMovieCard = z.output<typeof catalogOutput>["items"][number];
export type DiscoveryItem = z.output<typeof discoveryOutput>["items"][number];
type CatalogData = z.output<typeof catalogOutput>;
function enabled() {
  return (
    typeof document !== "undefined" &&
    document.querySelector('meta[name="homescreen-media"]')?.getAttribute("content") === "live"
  );
}
interface CatalogInput<Selected = CatalogData> {
  category: z.input<typeof catalogQuery>["category"];
  select?: (data: CatalogData) => Selected;
}
interface FilmInput<Selected = LiveFilmDetails> {
  id?: string | undefined;
  region?: string | undefined;
  select?: (data: LiveFilmDetails) => Selected;
}

function catalog<Selected = CatalogData>(input: CatalogInput<Selected>) {
  const { select, ...filters } = input;
  const query = catalogQuery.parse(filters);
  return queryOptions({
    queryKey: ["live-media", "catalog", query],
    queryFn: async ({ signal }) => {
      const response = await client.media.catalog.$get({ query }, { init: { signal } });
      return catalogOutput.parse(await response.json());
    },
    enabled: enabled(),
    staleTime: 120000,
    retry: false,
    ...(select ? { select } : {}),
  });
}
function film<Selected = LiveFilmDetails>(input: FilmInput<Selected>) {
  const { id, region = "US", select } = input;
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
    ...(select ? { select } : {}),
  });
}
function useCatalog<Selected = CatalogData>(input: CatalogInput<Selected>) {
  return useQuery(catalog(input));
}
function useFilm<Selected = LiveFilmDetails>(input: FilmInput<Selected>) {
  return useQuery(film(input));
}

function discovery(input: z.input<typeof discoveryQuery>) {
  const query = discoveryQuery.parse(input);
  return queryOptions({
    queryKey: ["live-media", "discovery", query],
    queryFn: async ({ signal }) => {
      const response = await client.media.discovery.$get({ query }, { init: { signal } });
      return discoveryOutput.parse(await response.json());
    },
    enabled: enabled(),
    staleTime: 120000,
    retry: false,
  });
}
function useDiscovery(input: z.input<typeof discoveryQuery>) {
  return useQuery(discovery(input));
}

export const MediaCatalog = {
  enabled,
  catalog,
  film,
  useCatalog,
  useFilm,
  discovery,
  useDiscovery,
};
