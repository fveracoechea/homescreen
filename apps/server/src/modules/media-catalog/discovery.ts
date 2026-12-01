import { z } from "zod";
import {
  DiscoveryItem,
  DiscoveryOutput,
  DiscoveryQuery,
} from "@homescreen/contracts/media-catalog/schemas";
import { Tmdb } from "../tmdb/main";
import { card, cardFields, type CardInput } from "./normalize";

interface DiscoveryRequest {
  signal: AbortSignal;
}
type DiscoveryInput = z.output<typeof DiscoveryQuery> & DiscoveryRequest;

async function trending(input: DiscoveryInput) {
  const { category, signal } = input;
  const data = await Tmdb.fetch("@get/3/trending/all/:time_window", {
    params: { time_window: category === "today" ? "day" : "week" },
    query: { language: "en-US" },
    signal,
  });
  if (!data.results) throw new Error("Missing trending results");
  return trendingCards(data.results)
    .map((item) => DiscoveryItem.parse(item))
    .slice(0, 20);
}

interface TrendingTitle extends CardInput {
  adult?: boolean | undefined;
  media_type?: string | undefined;
  name?: string | undefined;
  first_air_date?: string | undefined;
}

export function trendingCards(results: readonly TrendingTitle[]) {
  return results.flatMap((item) => {
    const { media_type: kind } = item;
    if (item.adult || (kind !== "movie" && kind !== "tv")) return [];
    return [
      {
        ...cardFields({
          ...item,
          title: kind === "tv" ? item.name : item.title,
          release_date: kind === "tv" ? item.first_air_date : item.release_date,
        }),
        kind,
        trailer: null,
      },
    ];
  });
}

async function television(input: DiscoveryInput) {
  const { signal } = input;
  const query = { language: "en-US", page: 1 };
  const entries: z.output<typeof DiscoveryItem>[] = [];
  const data = await Tmdb.fetch("@get/3/tv/on_the_air", { query, signal });
  if (!data.results) throw new Error("Missing TV results");
  for (const item of data.results) {
    if (item.adult) continue;
    entries.push({
      ...card({ ...item, title: item.name, release_date: item.first_air_date }),
      kind: "tv",
      trailer: null,
    });
  }
  return entries.slice(0, 20);
}

async function movies(input: DiscoveryInput) {
  const { category, region, signal } = input;
  const query = { language: "en-US", page: 1 };
  const entries: z.output<typeof DiscoveryItem>[] = [];
  const data =
    category === "popular"
      ? await Tmdb.fetch("@get/3/movie/popular", { query, signal })
      : category === "theaters"
        ? await Tmdb.fetch("@get/3/movie/now_playing", {
            query: { ...query, region },
            signal,
          })
        : await Tmdb.fetch("@get/3/discover/movie", {
            query: {
              ...query,
              sort_by: "popularity.desc",
              include_adult: false,
              watch_region: region,
              with_watch_monetization_types: category === "rent" ? "rent" : "flatrate",
            },
            signal,
          });
  if (!data.results) throw new Error("Missing movie results");
  for (const item of data.results) {
    if (!item.adult) entries.push({ ...card(item), kind: "movie", trailer: null });
  }
  return entries.slice(0, 20);
}

interface Video {
  key?: string | undefined;
  name?: string | undefined;
  official?: boolean | undefined;
  published_at?: string | undefined;
  site?: string | undefined;
  type?: string | undefined;
}

export function latestTrailer(results: readonly Video[]) {
  const video = [...results]
    .sort((left, right) => (right.published_at ?? "").localeCompare(left.published_at ?? ""))
    .find(
      (video) =>
        video.site === "YouTube" &&
        video.type === "Trailer" &&
        video.official === true &&
        video.key &&
        /^[A-Za-z0-9_-]{11}$/.test(video.key) &&
        video.name,
    );
  return video?.key && video.name ? { key: video.key, name: video.name } : null;
}

export async function discovery(input: DiscoveryInput) {
  const { section, category, signal } = input;
  const items =
    section === "trending"
      ? await trending(input)
      : category === "tv"
        ? await television(input)
        : await movies(input);
  if (section !== "trailers") return DiscoveryOutput.parse({ source: "live", items });

  // Bound video fan-out to four requests at once, without fetching full title details.
  for (let start = 0; start < items.length; start += 4) {
    await Promise.all(
      items.slice(start, start + 4).map(async (item) => {
        const data =
          item.kind === "tv"
            ? await Tmdb.fetch("@get/3/tv/:series_id/videos", {
                params: { series_id: item.id },
                query: { language: "en-US" },
                signal,
              })
            : await Tmdb.fetch("@get/3/movie/:movie_id/videos", {
                params: { movie_id: item.id },
                query: { language: "en-US" },
                signal,
              });
        if (!data.results) throw new Error("Missing trailer results");
        item.trailer = latestTrailer(data.results);
      }),
    );
  }
  return DiscoveryOutput.parse({ source: "live", items: items.filter((item) => item.trailer) });
}
