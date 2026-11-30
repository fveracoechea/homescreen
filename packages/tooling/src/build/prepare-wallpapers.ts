const maxWidth = 2240;
const maxBytes = 512 * 1024;
const media = new URL("../../../../apps/tv/public/media/", import.meta.url);

async function prepareWallpaper(path: string) {
  const input = Bun.file(path);
  const { width } = await input.image().metadata();
  const widths = new Set([Math.min(width, maxWidth), Math.min(width, 2000)]);

  for (const targetWidth of widths) {
    for (const quality of [82, 76, 70, 64, 58, 52]) {
      const image = input.image();
      if (targetWidth < width) image.resize(targetWidth);
      const bytes = await image.webp({ quality }).bytes();
      if (bytes.byteLength > maxBytes) continue;

      const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
      const file = `${hash.slice(0, 16)}.webp`;
      await Bun.write(new URL(file, media), bytes);
      console.log(JSON.stringify({ file, width: image.width, height: image.height }));
      return;
    }
  }

  throw new Error(`Cannot fit ${path} into ${maxBytes / 1024} KiB at the wallpaper size`);
}

const paths = Bun.argv.slice(2);
if (paths.length === 0) {
  console.error("Usage: bun run wallpapers:prepare <image> [image...]");
  process.exitCode = 1;
} else {
  for (const path of paths) await prepareWallpaper(path);
}
