interface Theme {
  wallpapers: readonly [string, ...string[]];
}

const themes = {
  nord: {
    wallpapers: ["d2626beb9df54155.webp", "8abd8cd1913b88bb.webp", "c35b623b17dd5108.webp"],
  },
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

  const alternatives = wallpapers.filter((name) => name !== previous);
  const wallpaper = alternatives[Math.floor(Math.random() * alternatives.length)] ?? wallpapers[0];
  root.dataset.theme = theme;
  root.style.setProperty("--home-wallpaper-image", `url("./media/${wallpaper}")`);

  try {
    storage?.setItem(key, wallpaper);
  } catch {
    // A fixed-file browser can deny storage access.
  }
}
