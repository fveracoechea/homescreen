import { Movie } from "../movie/main";
import { Tv } from "../tv/main";
import snapshot from "./catalog-snapshot.json";

const movies = new Map(Movie.offline.films.map((film) => [film.id, film]));
const shows = new Map(Tv.offline.shows.map((show) => [show.id, show]));
const groups = new Map(snapshot.categories.map((category) => [category.key, category]));

export const catalog = {
  retrieved: snapshot.retrieved,
  country: snapshot.country,
  items(input: { category: string }) {
    const { category } = input;
    return (groups.get(category)?.items ?? []).flatMap((entry) => {
      const item = entry.kind === "movie" ? movies.get(entry.id) : shows.get(entry.id);
      if (!item) return [];
      return [
        {
          ...item,
          kind: entry.kind,
          path: `/${entry.kind === "movie" ? "movies" : "tv"}/${entry.id}`,
        },
      ];
    });
  },
};
