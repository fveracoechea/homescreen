import "../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { activateTheme, nordWallpapers } from "./theme";

test("theme activation excludes a previously picked photo stored under its legacy filename", () => {
  const random = spyOn(Math, "random").mockReturnValue(0);
  const root = document.documentElement;
  const key = "homescreen:wallpaper:nord";
  try {
    window.localStorage.setItem(key, "e399ff984af6b0d5.webp");
    activateTheme(root);
    expect(root.dataset.homeWallpaper).toBe("417222");
    expect(window.localStorage.getItem(key)).toBe("417222");
  } finally {
    window.localStorage.removeItem(key);
    random.mockRestore();
  }
});

for (const { file, preview, title } of nordWallpapers) {
  test(`${title} uses a small local preview instead of bundling the full Home photo`, async () => {
    const image = await new Bun.Image(await (await fetch(preview)).bytes()).metadata();

    expect(image.width).toBeLessThanOrEqual(32);
    expect(image.height).toBeLessThanOrEqual(32);
    expect(preview.length).toBeLessThan(1_536);
    expect(await Bun.file(new URL(`../../public/media/${file}`, import.meta.url)).exists()).toBe(
      false,
    );
  });
}
