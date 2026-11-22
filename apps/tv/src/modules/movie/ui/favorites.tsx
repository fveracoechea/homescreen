import { useState } from "preact/hooks";
import { Button } from "../../../components/button/button";
import { Text } from "../../../components/typography/typography";

const movies = [
  { id: 693134, title: "Dune: Part Two" },
  { id: 329865, title: "Arrival" },
];

export function Favorites() {
  const [favorites, setFavorites] = useState(movies.map((movie) => movie.id));
  const [ratings, setRatings] = useState<Record<number, string>>({});
  return (
    <section aria-label="Preview movie favorites">
      <Text as="h2" size="heading">
        Favorite movies
      </Text>
      <p>Hardcoded local preview. Favorites and ratings are not sent to a server.</p>
      <ul>
        {movies.map((movie) => (
          <li key={movie.id}>
            <h3>{movie.title}</h3>
            <Button
              aria-pressed={favorites.includes(movie.id)}
              onClick={() =>
                setFavorites(
                  favorites.includes(movie.id)
                    ? favorites.filter((id) => id !== movie.id)
                    : [...favorites, movie.id],
                )
              }
            >
              {favorites.includes(movie.id)
                ? `Unfavorite ${movie.title}`
                : `Favorite ${movie.title}`}
            </Button>
            <label>
              Rate {movie.title}
              <select
                value={ratings[movie.id] ?? ""}
                onChange={(event) =>
                  setRatings({ ...ratings, [movie.id]: event.currentTarget.value })
                }
              >
                <option value="">Not rated</option>
                {Array.from({ length: 10 }, (_, index) => index + 1).map((rating) => (
                  <option key={rating} value={rating}>
                    {rating}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
