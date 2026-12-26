import { wallpaperAssets } from "./wallpapers.generated";

interface Wallpaper {
  id: number;
  file: string;
  preview: string;
  title: string;
  author: string;
  source: string;
}

interface Theme {
  wallpapers: readonly [Wallpaper, ...Wallpaper[]];
}

export const nordWallpapers = [
  {
    id: 28350221,
    ...wallpaperAssets[28350221],
    title: "Snow-capped peaks and clouds",
    author: "Andreas Ebner",
    source: "https://www.pexels.com/photo/a-mountain-with-snow-capped-peaks-and-clouds-28350221/",
  },
  {
    id: 417222,
    ...wallpaperAssets[417222],
    title: "Mountain in sunlight",
    author: "Pixabay",
    source: "https://www.pexels.com/photo/landscape-photography-of-mountain-417222/",
  },
  {
    id: 36638154,
    ...wallpaperAssets[36638154],
    title: "Snow-covered pine forest",
    author: "Mikhail Peace",
    source: "https://www.pexels.com/photo/idyllic-snow-covered-pine-forest-in-winter-36638154/",
  },
  {
    id: 30626339,
    ...wallpaperAssets[30626339],
    title: "Snowy forest trail",
    author: "Mikhail Peace",
    source: "https://www.pexels.com/photo/serene-snowy-path-through-winter-forest-30626339/",
  },
  {
    id: 30814735,
    ...wallpaperAssets[30814735],
    title: "Pines in winter sunlight",
    author: "Elina Volkova",
    source: "https://www.pexels.com/photo/snow-covered-pine-forest-in-winter-sunlight-30814735/",
  },
] as const satisfies Theme["wallpapers"];

const themes = {
  nord: { wallpapers: nordWallpapers },
} satisfies Record<string, Theme>;

const defaultTheme: keyof typeof themes = "nord";

export function activateTheme(root: HTMLElement) {
  const theme = defaultTheme;
  const { wallpapers } = themes[theme];
  const key = `homescreen:wallpaper:${theme}`;
  let storage: Storage | undefined;
  let previous: string | null = null;
  try {
    storage = root.ownerDocument.defaultView?.localStorage;
    previous = storage?.getItem(key) ?? null;
  } catch {
    storage = undefined;
  }

  const alternatives = wallpapers.filter(({ id }) => String(id) !== previous);
  const wallpaper = alternatives[Math.floor(Math.random() * alternatives.length)] ?? wallpapers[0];
  root.dataset.theme = theme;
  root.dataset.homeWallpaper = String(wallpaper.id);

  try {
    storage?.setItem(key, String(wallpaper.id));
  } catch {}
}
