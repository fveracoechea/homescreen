import { tv } from "tailwind-variants";
import { Text } from "../../../components/typography/typography";
import { nordWallpapers } from "../../../design-tokens/theme";

const credits = tv({ base: "flex flex-wrap items-center gap-5 py-8" });
const logo = tv({ base: "h-auto w-24 shrink-0" });

export function Credits() {
  return (
    <aside aria-label="Credits" className={credits()}>
      <img src="./media/9d542417b6d70776.svg" alt="TMDB" className={logo()} loading="lazy" />
      <Text as="p" size="caption" tone="muted">
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </Text>
      <Text as="p" size="caption" tone="muted">
        Watch availability supplied by JustWatch via TMDB.
      </Text>
      <Text as="p" size="caption" tone="muted" data-slot="wallpaper-credits">
        Nord wallpaper photos on Pexels:{" "}
        {nordWallpapers.map(({ source, title, author }, index) => (
          <span key={source}>
            {index > 0 && "; "}
            <a
              className="underline"
              href={source}
              target="_blank"
              rel="noreferrer"
              data-nav-id={`wallpaper-credit-${index}`}
              data-nav-row="wallpaper-credits"
              data-focus-ring=""
            >
              {title}
            </a>{" "}
            by {author}
          </span>
        ))}
        .
      </Text>
      <Text as="p" size="caption" tone="muted">
        Weather data by{" "}
        <a
          className="underline"
          href="https://open-meteo.com/en/licence"
          target="_blank"
          rel="noreferrer"
          data-nav-id="weather-credit"
          data-nav-row="weather-credit"
          data-focus-ring=""
        >
          Open-Meteo (CC BY 4.0)
        </a>
        . Homescreen rounds temperatures and shows selected hours.
      </Text>
    </aside>
  );
}
