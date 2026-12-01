import type {
  DiscoveryItem,
  LiveFilmDetails,
  LiveShowDetails,
} from "../modules/media-catalog/main";
import type { WatchAvailability } from "../modules/watch-guide/main";
import { Schema } from "effect";
import { ShowOutput } from "@homescreen/contracts/media/main";
import { showRpcResponse } from "./show-rpc-fixture";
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
const decodeShow = Schema.decodeUnknownSync(ShowOutput);

function availability(providers: Record<string, WatchAvailability | null>, region = "US") {
  const listings = providers[region];
  if (!listings) return null;
  return {
    ...listings,
    flatrate: listings.flatrate.map((provider) => ({ ...provider, logo: null })),
    rent: listings.rent.map((provider) => ({ ...provider, logo: null })),
    buy: listings.buy.map((provider) => ({ ...provider, logo: null })),
    free: listings.free.map((provider) => ({ ...provider, logo: null })),
    ads: listings.ads.map((provider) => ({ ...provider, logo: null })),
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

function showFixture(id: number, region: LiveShowDetails["region"] = "US"): LiveShowDetails {
  const show = series.get(id);
  if (!show) throw new Error("Missing test series");
  const { providers, ...details } = show;
  return {
    source: "live",
    region,
    availability: availability(providers, region),
    show: { ...details, originalLanguage: null, certification: null, seasonSummaries: [] },
  };
}

export async function mediaResponse(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.pathname === "/media/rpc") {
    const showResponse = await showRpcResponse(request, ({ id, region }) => {
      if (!series.has(id)) return;
      const data = showFixture(id, region);
      return decodeShow({
        ...data,
        show: {
          ...data.show,
          artwork: null,
          poster: null,
          cast: data.show.cast.map((person) => ({ ...person, portrait: null })),
        },
      });
    });
    if (showResponse) return showResponse;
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
