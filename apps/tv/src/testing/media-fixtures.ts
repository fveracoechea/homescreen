import type {
  DiscoveryItem,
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

export async function mediaResponse(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.pathname === "/media/rpc") {
    const weather = await weatherRpcResponse(request);
    if (weather) return weather;
    url.searchParams.set("section", "trending");
    url.searchParams.set("category", "today");
    const data = discoveryData(url);
    return discoveryRpcResponse(request, {
      ...data,
      items: data.items.map((item) => ({ ...item, artwork: null, poster: null, trailer: null })),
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
  return Response.json(discoveryData(url));
}

export async function discoveryRpcResponse(request: Request, value: unknown) {
  const message: unknown = await request.json();
  if (
    !message ||
    typeof message !== "object" ||
    !("id" in message) ||
    (typeof message.id !== "number" && typeof message.id !== "string") ||
    !("tag" in message) ||
    message.tag !== "TrendingToday" ||
    request.method !== "POST"
  ) {
    return Response.json({ error: "Unexpected fixture request" }, { status: 400 });
  }
  return Response.json([{ _tag: "Exit", requestId: message.id, exit: { _tag: "Success", value } }]);
}

export async function weatherRpcResponse(
  request: Request,
  exit: unknown = { _tag: "Success", value: { weather: null } },
) {
  if (request.method !== "POST" || new URL(request.url).pathname !== "/media/rpc") return;
  const message: unknown = await request.clone().json();
  if (
    message &&
    typeof message === "object" &&
    "tag" in message &&
    message.tag === "Weather" &&
    "id" in message &&
    (typeof message.id === "number" || typeof message.id === "string")
  ) {
    return Response.json([{ _tag: "Exit", requestId: message.id, exit }]);
  }
}

function discoveryData(url: URL) {
  const section = url.searchParams.get("section");
  const category = url.searchParams.get("category") ?? "trending";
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
