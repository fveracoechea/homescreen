interface Wallpaper {
  file: string;
  width: number;
  height: number;
  title: string;
  author: string;
  source: string;
}

interface Theme {
  wallpapers: readonly [Wallpaper, ...Wallpaper[]];
}

export const nordWallpapers = [
  {
    file: "e399ff984af6b0d5.webp",
    width: 2240,
    height: 1260,
    title: "Snow-capped peaks and clouds",
    author: "Andreas Ebner",
    source: "https://www.pexels.com/photo/a-mountain-with-snow-capped-peaks-and-clouds-28350221/",
  },
  {
    file: "7e298a40398ccb68.webp",
    width: 2000,
    height: 1125,
    title: "Mountain in sunlight",
    author: "Pixabay",
    source: "https://www.pexels.com/photo/landscape-photography-of-mountain-417222/",
  },
  {
    file: "9bac4245295c67a8.webp",
    width: 2240,
    height: 1499,
    title: "Snow-covered pine forest",
    author: "Mikhail Peace",
    source: "https://www.pexels.com/photo/idyllic-snow-covered-pine-forest-in-winter-36638154/",
  },
  {
    file: "57d71ae9c5e0905d.webp",
    width: 2240,
    height: 1493,
    title: "Snowy forest trail",
    author: "Mikhail Peace",
    source: "https://www.pexels.com/photo/serene-snowy-path-through-winter-forest-30626339/",
  },
  {
    file: "f2420c334a3d679b.webp",
    width: 2000,
    height: 1333,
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

  const alternatives = wallpapers.filter(({ file }) => file !== previous);
  const wallpaper = alternatives[Math.floor(Math.random() * alternatives.length)] ?? wallpapers[0];
  root.dataset.theme = theme;
  root.dataset.homeWallpaper = wallpaper.file;

  try {
    storage?.setItem(key, wallpaper.file);
  } catch {
    // A fixed-file browser can deny storage access.
  }
}
