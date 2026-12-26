import { expect, test } from "bun:test";
import { nordWallpapers } from "./theme";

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
