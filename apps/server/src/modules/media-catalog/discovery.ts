import { z } from "zod";
import {
  discoveryItem,
  discoveryOutput,
  discoveryQuery,
} from "@homescreen/contracts/media-catalog/schemas";
import { Tmdb } from "../tmdb/main";
import type { TmdbSettings } from "../tmdb/main";
import { card } from "./normalize";

interface DiscoveryRequest {
  signal: AbortSignal;
}
type DiscoveryInput = z.output<typeof discoveryQuery> & DiscoveryRequest;

async function trending(settings: TmdbSettings, input: DiscoveryInput) {
  const { category, signal } = input;
  const entries: z.output<typeof discoveryItem>[] = [];
  const data = await Tmdb.request(settings, "@get/3/trending/all/:time_window", {
    params: { time_window: category === "today" ? "day" : "week" },
    query: { language: "en-US" },
    signal,
  });
  if (!data.results) throw new Error("Missing trending results");
  for (const item of data.results) {
    if (item.adult || (item.media_type !== "movie" && item.media_type !== "tv")) continue;
    const kind = item.media_type;
    entries.push({
      ...card({
        ...item,
        title: kind === "tv" ? item.name : item.title,
        release_date: kind === "tv" ? item.first_air_date : item.release_date,
      }),
      kind,
      trailer: null,
    });
  }
  return entries.slice(0, 20);
}

async function television(settings: TmdbSettings, input: DiscoveryInput) {
  const { signal } = input;
  const query = { language: "en-US", page: 1 };
  const entries: z.output<typeof discoveryItem>[] = [];
  const data = await Tmdb.request(settings, "@get/3/tv/on_the_air", { query, signal });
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

async function movies(settings: TmdbSettings, input: DiscoveryInput) {
  const { category, region, signal } = input;
  const query = { language: "en-US", page: 1 };
  const entries: z.output<typeof discoveryItem>[] = [];
  const data =
    category === "popular"
      ? await Tmdb.request(settings, "@get/3/movie/popular", { query, signal })
      : category === "theaters"
        ? await Tmdb.request(settings, "@get/3/movie/now_playing", {
            query: { ...query, region },
            signal,
          })
        : await Tmdb.request(settings, "@get/3/discover/movie", {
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

export async function discovery(settings: TmdbSettings, input: DiscoveryInput) {
  const { section, category, signal } = input;
  const items =
    section === "trending"
      ? await trending(settings, input)
      : category === "tv"
        ? await television(settings, input)
        : await movies(settings, input);
  if (section !== "trailers") return discoveryOutput.parse({ source: "live", items });

  // Bound video fan-out to four requests at once, without fetching full title details.
  for (let start = 0; start < items.length; start += 4) {
    await Promise.all(
      items.slice(start, start + 4).map(async (item) => {
        const data =
          item.kind === "tv"
            ? await Tmdb.request(settings, "@get/3/tv/:series_id/videos", {
                params: { series_id: item.id },
                query: { language: "en-US" },
                signal,
              })
            : await Tmdb.request(settings, "@get/3/movie/:movie_id/videos", {
                params: { movie_id: item.id },
                query: { language: "en-US" },
                signal,
              });
        if (!data.results) throw new Error("Missing trailer results");
        const video = [...data.results]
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
        if (video?.key && video.name) item.trailer = { key: video.key, name: video.name };
      }),
    );
  }
  return discoveryOutput.parse({ source: "live", items: items.filter((item) => item.trailer) });
}
