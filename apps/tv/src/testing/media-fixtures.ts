import { Schema } from "effect";
import {
  DiscoveryInput,
  FilmInput,
  FilmOutput,
  TrendingTodayInput,
} from "@homescreen/contracts/media/main";
import type {
  DiscoveryItem,
  DiscoveryQuery,
  LiveFilmDetails,
  LiveShowDetails,
} from "../modules/media-catalog/main";
import type { WatchAvailability } from "../modules/watch-guide/main";
import movies from "./data/movies.json";
import details from "./data/movie-details.json";
import shows from "./data/shows.json";
import discovery from "./data/discovery.json";

const movieDetails = new Map(details.movies.map((film) => [film.id, film]));
const films = new Map(
  movies.movies.map((film) => {
    const detail = movieDetails.get(film.id);
    if (!detail) throw new Error("Missing test movie details");
    return [film.id, { ...film, ...detail }];
  }),
);
const series = new Map(shows.shows.map((show) => [show.id, show]));
const groups = new Map(discovery.categories.map((category) => [category.key, category.items]));

function availability(providers: Record<string, WatchAvailability | null>) {
  const us = providers.US;
  if (!us) return null;
  return {
    ...us,
    flatrate: us.flatrate.map((provider) => ({ ...provider, logo: null })),
    rent: us.rent.map((provider) => ({ ...provider, logo: null })),
    buy: us.buy.map((provider) => ({ ...provider, logo: null })),
    free: us.free.map((provider) => ({ ...provider, logo: null })),
    ads: us.ads.map((provider) => ({ ...provider, logo: null })),
  };
}

export function filmFixture(id = 693134): LiveFilmDetails {
  const film = films.get(id);
  if (!film) throw new Error("Missing test movie");
  return {
    source: "live",
    region: "US",
    availability: availability(film.providers),
    film: { ...film, budget: null, originalLanguage: null, certification: null },
  };
}

export function showFixture(id = 84773): LiveShowDetails {
  const show = series.get(id);
  if (!show) throw new Error("Missing test series");
  return {
    source: "live",
    region: "US",
    availability: availability(show.providers),
    show: { ...show, originalLanguage: null, certification: null, seasonSummaries: [] },
  };
}

function tmdbImage(path: string | null, size: "w780" | "w500" | "w185") {
  const name = path?.match(/^\.\/media\/([a-f0-9]+\.(?:jpg|png|webp))$/)?.[1];
  return name ? `https://image.tmdb.org/t/p/${size}/${name}` : null;
}

function filmRpcFixture(id: string, region: LiveFilmDetails["region"]): LiveFilmDetails | null {
  if (!films.has(Number(id))) return null;
  const value = filmFixture(Number(id));
  const { film } = value;
  return {
    ...value,
    region,
    availability: region === "US" ? value.availability : null,
    film: {
      ...film,
      artwork: tmdbImage(film.artwork, "w780"),
      poster: tmdbImage(film.poster, "w500"),
      cast: film.cast.map((member) => ({
        ...member,
        portrait: tmdbImage(member.portrait, "w185"),
      })),
    },
  };
}

export async function mediaResponse(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.pathname === "/media/rpc") {
    const film = await filmRpcResponse(request.clone(), filmRpcFixture);
    if (film) return film;
    return discoveryRpcFixture(request, ({ section, category }) => {
      const data = discoveryData(section, category);
      return {
        ...data,
        items: data.items.map(({ trailer, ...item }) => ({
          ...item,
          artwork: null,
          poster: null,
          trailer:
            section === "trailers" && trailer ? { key: trailer.key, name: trailer.name } : null,
        })),
      };
    });
  }
  if (url.pathname === "/media/weather") return Response.json({ weather: null });
  const id = Number(url.pathname.split("/").at(-1));
  if (url.pathname.startsWith("/media/movies/"))
    return films.has(id)
      ? Response.json(filmFixture(id))
      : new Response("Not found", { status: 404 });
  if (url.pathname.startsWith("/media/tv/"))
    return series.has(id)
      ? Response.json(showFixture(id))
      : new Response("Not found", { status: 404 });
  return Response.json(
    discoveryData(url.searchParams.get("section"), url.searchParams.get("category") ?? "trending"),
  );
}

const encodeFilm = Schema.encodeSync(FilmOutput);
const filmTag = Schema.is(Schema.Struct({ tag: Schema.Literal("Film") }));
const decodeFilmRequest = Schema.decodeUnknownOption(
  Schema.Struct({
    id: Schema.Union([Schema.Int, Schema.String]),
    tag: Schema.Literal("Film"),
    payload: FilmInput,
  }),
);

export async function filmRpcResponse(
  request: Request,
  load: (
    id: string,
    region: LiveFilmDetails["region"],
  ) => LiveFilmDetails | null | Promise<LiveFilmDetails | null>,
) {
  const message: unknown = await request.json();
  if (!filmTag(message)) return;
  const parsed = decodeFilmRequest(message);
  if (request.method !== "POST" || parsed._tag === "None")
    return Response.json({ error: "Invalid Film fixture request" }, { status: 400 });
  const {
    id: requestId,
    payload: { id, region = "US" },
  } = parsed.value;
  const value = await load(id, region);
  const exit = value
    ? { _tag: "Success", value: encodeFilm(value) }
    : { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaNotFound", id } }] };
  return Response.json([{ _tag: "Exit", requestId, exit }]);
}

const decodeDiscovery = Schema.decodeUnknownOption(DiscoveryInput, { onExcessProperty: "error" });
const decodeToday = Schema.decodeUnknownOption(TrendingTodayInput, { onExcessProperty: "error" });

async function readDiscoveryRequest(request: Request) {
  if (request.method !== "POST") return;
  const message: unknown = await request.json();
  if (
    !message ||
    typeof message !== "object" ||
    !("id" in message) ||
    (typeof message.id !== "number" && typeof message.id !== "string") ||
    !("tag" in message) ||
    !("payload" in message)
  )
    return;
  if (message.tag === "TrendingToday") {
    const payload = decodeToday(message.payload);
    if (payload._tag === "Some")
      return {
        id: message.id,
        query: { section: "trending", category: "today", ...payload.value } as const,
      };
  }
  if (message.tag === "Discovery") {
    const payload = decodeDiscovery(message.payload);
    if (payload._tag === "Some") return { id: message.id, query: payload.value };
  }
}

export function discoveryRpcResponse(request: Request, value: unknown) {
  return discoveryRpcFixture(request, () => value);
}

export async function discoveryRpcFixture(
  request: Request,
  fixture: (query: DiscoveryQuery) => unknown,
) {
  const message = await readDiscoveryRequest(request);
  if (!message) return Response.json({ error: "Unexpected fixture request" }, { status: 400 });
  const value = await fixture(message.query);
  if (value instanceof Response) return value;
  return Response.json([{ _tag: "Exit", requestId: message.id, exit: { _tag: "Success", value } }]);
}

function discoveryData(section: string | null, category: string) {
  const entries =
    section === "trending"
      ? [
          ...(category === "today" ? [{ kind: "movie", id: 693134 }] : []),
          ...(groups.get("trending") ?? []),
        ]
      : (groups.get(category) ?? []);
  const items: DiscoveryItem[] = [];
  for (const entry of entries) {
    const item = entry.kind === "movie" ? films.get(entry.id) : series.get(entry.id);
    if (!item) continue;
    const trailer = item.trailers[0] ?? null;
    if (section === "trailers" && !trailer) continue;
    items.push({
      id: item.id,
      kind: entry.kind === "movie" ? "movie" : "tv",
      title: item.title,
      overview: item.overview,
      year: item.year,
      artwork: item.artwork,
      poster: item.poster,
      trailer,
    });
  }
  return { source: "live", items };
}
