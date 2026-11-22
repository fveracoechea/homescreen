import { useState } from "preact/hooks";
import { Button } from "../../../components/button/button";
import { Text } from "../../../components/typography/typography";

const initial = ["Dune: Part Two", "Arrival"];
const example = "The Matrix";

export function Editor() {
  const [titles, setTitles] = useState(initial);
  return (
    <section aria-label="Preview watchlist">
      <Text as="h2" size="heading">
        Watchlist
      </Text>
      <p>Local preview. Changes last until the page reloads.</p>
      {titles.length ? (
        <ul>
          {titles.map((title) => (
            <li key={title}>
              {title}{" "}
              <Button
                aria-label={`Remove ${title} from watchlist`}
                onClick={() => setTitles(titles.filter((item) => item !== title))}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Your watchlist is empty.</p>
      )}
      <Button disabled={titles.includes(example)} onClick={() => setTitles([...titles, example])}>
        Add The Matrix
      </Button>
      <Button disabled={!titles.length} onClick={() => setTitles([])}>
        Clear watchlist
      </Button>
    </section>
  );
}
