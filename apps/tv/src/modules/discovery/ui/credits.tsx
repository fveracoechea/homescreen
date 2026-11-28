import { tv } from "tailwind-variants";
import { Text } from "../../../components/typography/typography";

const credits = tv({ base: "flex flex-wrap items-center gap-5 py-8" });
const logo = tv({ base: "h-auto w-24 shrink-0" });

export function Credits() {
  return (
    <aside aria-label="Credits" class={credits()}>
      <img src="./media/9d542417b6d70776.svg" alt="TMDB" class={logo()} loading="lazy" />
      <Text as="p" size="caption" tone="muted">
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </Text>
      <Text as="p" size="caption" tone="muted">
        Watch availability supplied by JustWatch via TMDB.
      </Text>
      <Text as="p" size="caption" tone="muted">
        Nord wallpaper photography by Francesco Ungaro,{" "}
        <a
          class="underline"
          href="https://www.pexels.com/photo/mountains-under-fog-on-sea-shore-5111059/"
          target="_blank"
          rel="noreferrer"
        >
          Julia Volk
        </a>
        , and Raul Ling via Pexels.
      </Text>
      <Text as="p" size="caption" tone="muted">
        Weather data by{" "}
        <a
          class="underline"
          href="https://open-meteo.com/en/licence"
          target="_blank"
          rel="noreferrer"
        >
          Open-Meteo (CC BY 4.0)
        </a>
        . Homescreen rounds temperatures and shows selected hours.
      </Text>
    </aside>
  );
}
