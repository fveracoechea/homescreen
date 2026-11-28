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
        Nord wallpaper photography by Francesco Ungaro, Nunzio Guerrera, and Raul Ling via Pexels.
      </Text>
    </aside>
  );
}
