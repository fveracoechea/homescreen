import movies from "../../../testing/data/movies.json";
import details from "../../../testing/data/movie-details.json";
import series from "../../../testing/data/shows.json";
import extraTitles from "./extra-titles.json";

declare const __EXPLORE_MEDIA__: string;

function image(path: string | null) {
  const file = path?.split("/").pop();
  return `${__EXPLORE_MEDIA__}${file}`;
}

function previewTitles() {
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
const preview =
  typeof __EXPLORE_MEDIA__ === "undefined" ? [] : [...previewTitles(), ...extraTitles];
const catalog = preview.map((item) => ({
  id: item.id,
  title: item.title,
  kind: item.kind,
  genres: item.genres,
  year: item.date.slice(0, 4),
  date: item.date,
  rating: item.rating,
  rank: rank.get(item.id) ?? 100,
  poster: item.poster?.startsWith("https://") ? item.poster : image(item.poster),
}));

const genres = [...new Set(catalog.flatMap((item) => item.genres))].sort();

export const initial = {
  kind: "Movie",
  genre: "All",
  sort: "Popularity",
  query: "",
};

export type Filters = typeof initial;

export const choices = {
  kind: [initial.kind, "TV show"],
  genre: [initial.genre, ...genres],
  sort: [initial.sort, "Rating", "Newest first"],
};

const genresByKind = new Map(
  choices.kind.map((kind) => {
    const available = new Set(catalog.flatMap((item) => (item.kind === kind ? item.genres : [])));
    return [kind, [initial.genre, ...genres.filter((genre) => available.has(genre))]];
  }),
);

export function genresFor(kind: string) {
  return genresByKind.get(kind) ?? choices.genre;
}

export const columns = 6;

export const pageSize = columns * 4;

export const maxPages = 3;

export function results(filters: Filters) {
  const { query, kind, genre, sort } = filters;
  return catalog
    .filter(
      (item) =>
        item.title.toLowerCase().includes(query.trim().toLowerCase()) &&
        item.kind === kind &&
        (genre === initial.genre || item.genres.includes(genre)),
    )
    .sort((a, b) => {
      if (sort === "Rating") return b.rating - a.rating;
      if (sort === "Newest first") return b.date.localeCompare(a.date);
      return a.rank - b.rank;
    })
    .slice(0, pageSize * maxPages);
}
