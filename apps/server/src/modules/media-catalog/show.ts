import { z } from "zod";
import { ShowOutput } from "@homescreen/contracts/media-catalog/schemas";
import type {
  TvSeriesDetailsResponse,
  TvSeriesAggregateCreditsResponse,
  TvSeriesVideosResponse,
  TvSeriesWatchProvidersResponse,
} from "@homescreen/contracts/tmdb/v3.generated";
import { image, providersFor } from "./normalize";

interface ShowInput {
  show: z.output<typeof TvSeriesDetailsResponse>;
  credits: z.output<typeof TvSeriesAggregateCreditsResponse>;
  videos: z.output<typeof TvSeriesVideosResponse>;
  providers: z.output<typeof TvSeriesWatchProvidersResponse>;
  region: z.output<typeof ShowOutput>["region"];
}

function metadata(show: ShowInput["show"]) {
  return {
    id: show.id,
    title: show.name,
    overview: show.overview ?? "",
    year: show.first_air_date?.slice(0, 4) ?? "",
    firstAirDate: show.first_air_date ?? "",
    artwork: image(show.backdrop_path, "w780"),
    poster: image(show.poster_path, "w500"),
    status: show.status ?? "Not listed",
    tagline: show.tagline ?? "",
    rating: show.vote_average ?? null,
    votes: show.vote_count ?? null,
    seasons: show.number_of_seasons ?? null,
    episodes: show.number_of_episodes ?? null,
    originalLanguage: show.original_language || null,
  };
}

export function showDetail(input: ShowInput) {
  const { show, credits, videos, providers, region } = input;
  const listings = providers.results?.[region];
  return ShowOutput.parse({
    source: "live",
    region,
    availability: listings
      ? {
          link: listings.link,
          flatrate: providersFor(listings.flatrate),
          rent: providersFor(listings.rent),
          buy: providersFor(listings.buy),
          free: providersFor(listings.free),
          ads: providersFor(listings.ads),
        }
      : null,
    show: {
      ...metadata(show),
      runtimes: (show.episode_run_time ?? []).filter((runtime) => runtime > 0),
      creators: (show.created_by ?? []).flatMap((person) => (person.name ? [person.name] : [])),
      genres: (show.genres ?? []).flatMap((genre) => (genre.name ? [genre.name] : [])),
      languages: (show.spoken_languages ?? []).flatMap((language) =>
        language.english_name ? [language.english_name] : [],
      ),
      cast: (credits.cast ?? [])
        .filter((person) => person.id && person.name)
        .slice(0, 20)
        .map((person) => ({
          id: person.id,
          name: person.name,
          character: (person.roles ?? [])
            .flatMap((role) => (role.character ? [role.character] : []))
            .join(" / "),
          portrait: image(person.profile_path, "w185"),
        })),
      trailers: (videos.results ?? [])
        .filter(
          (video) =>
            video.site === "YouTube" &&
            video.type === "Trailer" &&
            video.official &&
            /^[A-Za-z0-9_-]{11}$/.test(video.key ?? ""),
        )
        .slice(0, 10)
        .map((video) => ({ key: video.key, name: video.name ?? "Trailer" })),
      seasonSummaries: (show.seasons ?? [])
        .filter((season) => season.id && season.season_number !== undefined)
        .sort(
          (a, b) =>
            (a.season_number === 0 ? Infinity : (a.season_number ?? Infinity)) -
            (b.season_number === 0 ? Infinity : (b.season_number ?? Infinity)),
        )
        .map((season) => ({
          id: season.id,
          number: season.season_number,
          title:
            season.name ||
            (season.season_number === 0 ? "Specials" : `Season ${season.season_number}`),
          airDate: season.air_date || null,
          episodes: season.episode_count ?? null,
          overview: season.overview ?? "",
          poster: image(season.poster_path, "w500"),
        })),
    },
  });
}
