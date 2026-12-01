import { CatalogItem, FilmOutput } from "@homescreen/contracts/media-catalog/schemas";
import type {
  MovieDetailsResponse,
  MovieCreditsResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
  MovieReleaseDatesResponse,
} from "../tmdb/main";

export type CardInput = Pick<
  typeof MovieDetailsResponse.Type,
  "id" | "title" | "overview" | "release_date" | "backdrop_path" | "poster_path"
>;

export function image(path: string | null | undefined, size: "w780" | "w500" | "w185") {
  return path && /^\/[A-Za-z0-9]+\.(jpg|png|webp)$/.test(path)
    ? `https://image.tmdb.org/t/p/${size}${path}`
    : null;
}

export function card(input: CardInput) {
  return CatalogItem.parse(cardFields(input));
}

export function cardFields(input: CardInput) {
  return {
    id: input.id,
    title: input.title,
    overview: input.overview ?? "",
    year: input.release_date?.slice(0, 4) ?? "",
    artwork: image(input.backdrop_path, "w780"),
    poster: image(input.poster_path, "w500"),
  };
}

interface DetailInput {
  film: typeof MovieDetailsResponse.Type;
  credits: typeof MovieCreditsResponse.Type;
  videos: typeof MovieVideosResponse.Type;
  providers: typeof MovieWatchProvidersResponse.Type;
  releases?: typeof MovieReleaseDatesResponse.Type | null;
  region: "US" | "GB" | "CA";
}

function production(film: typeof MovieDetailsResponse.Type) {
  return {
    originalTitle: film.original_title ?? "",
    productionCompanies: (film.production_companies ?? []).flatMap((company) =>
      company.name ? [company.name] : [],
    ),
    productionCountries: (film.production_countries ?? []).flatMap((country) =>
      country.name ? [country.name] : [],
    ),
    revenue: film.revenue && film.revenue > 0 ? film.revenue : null,
  };
}

function metadata(film: typeof MovieDetailsResponse.Type) {
  return {
    ...production(film),
    runtime: film.runtime ?? 0,
    status: film.status ?? "Not listed",
    tagline: film.tagline ?? "",
    releaseDate: film.release_date ?? "",
    budget: film.budget && film.budget > 0 ? film.budget : null,
    originalLanguage: film.original_language || null,
    rating: film.vote_average ?? null,
    votes: film.vote_count ?? null,
    genres: (film.genres ?? []).flatMap((genre) => (genre.name ? [genre.name] : [])),
    languages: (film.spoken_languages ?? []).flatMap((language) =>
      language.english_name ? [language.english_name] : [],
    ),
  };
}

export function detail(input: DetailInput) {
  return FilmOutput.parse(detailFields(input));
}

export function detailFields(input: DetailInput) {
  const { film, credits, videos, providers, releases, region } = input;
  const listings = providers.results?.[region];
  const availability = listings
    ? {
        link: listings.link,
        flatrate: providersFor(listings.flatrate),
        rent: providersFor(listings.rent),
        buy: providersFor(listings.buy),
        free: providersFor(listings.free),
        ads: providersFor(listings.ads),
      }
    : null;
  return {
    source: "live" as const,
    region,
    availability,
    film: {
      ...cardFields(film),
      ...metadata(film),
      certification:
        releases?.results
          ?.find((country) => country.iso_3166_1 === "US")
          ?.release_dates?.find((release) => release.certification?.trim())
          ?.certification?.trim() ?? null,
      directors: (credits.crew ?? []).flatMap((person) =>
        person.job === "Director" && person.name ? [person.name] : [],
      ),
      cast: (credits.cast ?? [])
        .filter((person) => person.id && person.name)
        .slice(0, 20)
        .map((person) => ({
          id: person.id,
          name: person.name,
          character: person.character ?? "",
          portrait: image(person.profile_path, "w185"),
        })),
      trailers: trailersFor(videos.results),
    },
  };
}

interface VideoInput {
  site?: string | undefined;
  type?: string | undefined;
  official?: boolean | undefined;
  key?: string | undefined;
  name?: string | undefined;
}

export function trailersFor(videos: readonly VideoInput[] | undefined) {
  return (videos ?? [])
    .filter(
      (video) =>
        video.site === "YouTube" &&
        video.type === "Trailer" &&
        video.official &&
        /^[A-Za-z0-9_-]{11}$/.test(video.key ?? ""),
    )
    .slice(0, 10)
    .map((video) => ({ key: video.key, name: video.name ?? "Trailer" }));
}

interface ProviderInput {
  provider_id?: number | undefined;
  provider_name?: string | undefined;
  logo_path?: string | null | undefined;
}
export function providersFor(providers: readonly ProviderInput[] | undefined) {
  return (providers ?? []).map((provider) => ({
    id: provider.provider_id,
    name: provider.provider_name,
    logo: image(provider.logo_path, "w185"),
  }));
}
