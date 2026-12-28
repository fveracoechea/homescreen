import { wallpaperAssets } from "./wallpapers.generated";

interface Wallpaper {
  id: number;
  file: string;
  preview: string;
  legacyFile: string | undefined;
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
    legacyFile: "e399ff984af6b0d5.webp",
    title: "Snow-capped peaks and clouds",
    author: "Andreas Ebner",
    source: "https://www.pexels.com/photo/a-mountain-with-snow-capped-peaks-and-clouds-28350221/",
  },
  {
    id: 417222,
    ...wallpaperAssets[417222],
    legacyFile: "7e298a40398ccb68.webp",
    title: "Mountain in sunlight",
    author: "Pixabay",
    source: "https://www.pexels.com/photo/landscape-photography-of-mountain-417222/",
  },
  {
    id: 36638154,
    ...wallpaperAssets[36638154],
    legacyFile: "9bac4245295c67a8.webp",
    title: "Snow-covered pine forest",
    author: "Mikhail Peace",
    source: "https://www.pexels.com/photo/idyllic-snow-covered-pine-forest-in-winter-36638154/",
  },
  {
    id: 30626339,
    ...wallpaperAssets[30626339],
    legacyFile: "57d71ae9c5e0905d.webp",
    title: "Snowy forest trail",
    author: "Mikhail Peace",
    source: "https://www.pexels.com/photo/serene-snowy-path-through-winter-forest-30626339/",
  },
  {
    id: 30814735,
    ...wallpaperAssets[30814735],
    legacyFile: "f2420c334a3d679b.webp",
    title: "Pines in winter sunlight",
    author: "Elina Volkova",
    source: "https://www.pexels.com/photo/snow-covered-pine-forest-in-winter-sunlight-30814735/",
  },
  {
    id: 30611608,
    ...wallpaperAssets[30611608],
    legacyFile: undefined,
    title: "Majestic snow-covered pine forest landscape",
    author: "Leon Aschemann",
    source: "https://www.pexels.com/photo/majestic-snow-covered-pine-forest-landscape-30611608/",
  },
  {
    id: 247569,
    ...wallpaperAssets[247569],
    legacyFile: undefined,
    title: "Trees against clear sky during winter",
    author: "Pixabay",
    source: "https://www.pexels.com/photo/trees-against-clear-sky-during-winter-247569/",
  },
  {
    id: 19381043,
    ...wallpaperAssets[19381043],
    legacyFile: undefined,
    title: "White trees in park in winter",
    author: "Gosia K",
    source: "https://www.pexels.com/photo/white-trees-in-park-in-winter-19381043/",
  },
  {
    id: 35920403,
    ...wallpaperAssets[35920403],
    legacyFile: undefined,
    title: "Serene winter landscape in Saku, Estonia",
    author: "Margo Evardson",
    source: "https://www.pexels.com/photo/serene-winter-landscape-in-saku-estonia-35920403/",
  },
  {
    id: 101529,
    ...wallpaperAssets[101529],
    legacyFile: undefined,
    title: "Pink-leaved tree during daytime",
    author: "Pixabay",
    source: "https://www.pexels.com/photo/pink-leaved-tree-during-daytime-101529/",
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

  const alternatives = wallpapers.filter(
    ({ id, legacyFile }) => String(id) !== previous && legacyFile !== previous,
  );
  const wallpaper = alternatives[Math.floor(Math.random() * alternatives.length)] ?? wallpapers[0];
  root.dataset.theme = theme;
  root.dataset.homeWallpaper = String(wallpaper.id);

  try {
    storage?.setItem(key, String(wallpaper.id));
  } catch {}
}
