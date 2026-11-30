import { expect, test } from "bun:test";
import { nordWallpapers } from "./theme";

for (const { file, title, width, height } of nordWallpapers) {
  test(`${title} fits the Home wallpaper budget`, async () => {
    const asset = Bun.file(new URL(`../../public/media/${file}`, import.meta.url));
    const image = await asset.image().metadata();

    expect(image.width).toBe(width);
    expect(image.height).toBe(height);
    expect(image.width).toBeLessThanOrEqual(2240);
    expect(asset.size).toBeLessThanOrEqual(512 * 1024);
  });
}
