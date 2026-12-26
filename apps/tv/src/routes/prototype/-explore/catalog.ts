import { Env } from "../../../env";
import movies from "../../../testing/data/movies.json";
import details from "../../../testing/data/movie-details.json";
import series from "../../../testing/data/shows.json";

const apps = new Map([
  [1899, "HBO Max"],
  [8, "Netflix"],
  [9, "Prime Video"],
  [10, "Prime Video"],
  [2, "Apple TV"],
  [350, "Apple TV"],
  [337, "Disney+"],
  [15, "Hulu"],
  [192, "YouTube"],
  [386, "Peacock"],
  [531, "Paramount+"],
]);

interface Provider {
  id: number;
}

function providers(list: Provider[]) {
  return list.flatMap(({ id }) => apps.get(id) ?? []);
}

function image(path: string | null) {
  const file = path?.split("/").pop();
  return `${Env.exploreMedia}${file}`;
}

function previewTitles() {
  if (!Env.exploreMedia) return [];
  const films = new Map(movies.movies.map((movie) => [movie.id, movie]));
  return [
    ...details.movies.flatMap((detail) => {
      const film = films.get(detail.id);
      return film ? [{ ...film, ...detail, kind: "Movie", date: detail.releaseDate }] : [];
    }),
    ...series.shows.map((show) => ({ ...show, kind: "TV show", date: show.firstAirDate })),
  ];
}

const trending = [
  693134, 84773, 687163, 456, 1184918, 335984, 291507, 157336, 969681, 1416, 329865,
];
const rank = new Map(trending.map((id, index) => [id, index]));
export const catalog = previewTitles().flatMap((item) => {
  const us = item.providers.US;
  if (!us) return [];
  const offers = {
    Stream: providers(us.flatrate),
    Rent: providers(us.rent),
    Buy: providers(us.buy),
  };
  if (!Object.values(offers).flat().length) return [];
  return [
    {
      id: item.id,
      title: item.title,
      kind: item.kind,
      genres: item.genres,
      year: item.date.slice(0, 4),
      date: item.date,
      rating: item.rating,
      rank: rank.get(item.id) ?? 100,
      offers,
      poster: image(item.poster),
    },
  ];
});

const genres = [...new Set(catalog.flatMap((item) => item.genres))].sort();
const services = [...new Set(catalog.flatMap((item) => Object.values(item.offers).flat()))].sort();

export const initial = {
  kind: "All titles",
  genre: "All genres",
  app: "All apps",
  mode: "Any access",
  sort: "Popularity",
  query: "",
};

export type Filters = typeof initial;

export const choices = {
  kind: [initial.kind, "Movie", "TV show"],
  genre: [initial.genre, ...genres],
  mode: [initial.mode, "Stream", "Rent", "Buy"],
  app: [initial.app, ...services],
  sort: [initial.sort, "Rating", "Newest first"],
};

export function results(filters: Filters) {
  const { query, kind, genre, app, mode, sort } = filters;
  return catalog
    .filter(
      (item) =>
        item.title.toLowerCase().includes(query.trim().toLowerCase()) &&
        (kind === initial.kind || item.kind === kind) &&
        (genre === initial.genre || item.genres.includes(genre)) &&
        Object.entries(item.offers).some(
          ([key, names]) =>
            (mode === initial.mode || key === mode) &&
            (app === initial.app ? names.length > 0 : names.includes(app)),
        ),
    )
    .sort((a, b) => {
      if (sort === "Rating") return b.rating - a.rating;
      if (sort === "Newest first") return b.date.localeCompare(a.date);
      return a.rank - b.rank;
    });
}
