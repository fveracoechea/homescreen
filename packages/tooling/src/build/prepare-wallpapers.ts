import { resolve } from "node:path";

const sourceIds = [28350221, 417222, 36638154, 30626339, 30814735];
const server = new URL("../../../../apps/server/src/modules/wallpapers/", import.meta.url);
const tv = new URL("../../../../apps/tv/src/design-tokens/", import.meta.url);

async function preparePhoto(path: string) {
  const { width, height } = await Bun.file(path).image().metadata();
  const scale = Math.floor(Math.min(width / 16, height / 9));
  if (scale < 120) throw new Error(`${path} cannot cover 1920×1080 without enlargement`);

  const cropWidth = scale * 16;
  const cropHeight = scale * 9;
  const x = Math.round((width - cropWidth) / 2);
  const y = Math.round((height - cropHeight) * 0.44);
  const crop = Bun.spawnSync(
    ["magick", path, "-crop", `${cropWidth}x${cropHeight}+${x}+${y}`, "+repage", "PNG24:-"],
    { stderr: "inherit" },
  );
  if (crop.exitCode !== 0) throw new Error(`Cannot crop ${path}`);

  const bytes = await new Bun.Image(crop.stdout).resize(1920, 1080).webp({ quality: 90 }).bytes();
  const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
  const file = `${hash.slice(0, 16)}.webp`;
  const preview = await new Bun.Image(bytes).placeholder();
  await Bun.write(new URL(`photos/${file}`, server), bytes);
  console.log(`${path}: ${width}×${height} → ${file} (${bytes.byteLength} bytes)`);
  return { file, preview };
}

const directory = Bun.argv[2];
if (!directory || Bun.argv.length !== 3) {
  console.error("Usage: bun run wallpapers:prepare <directory containing the five Pexels JPEGs>");
  process.exit(1);
}

const references: string[] = [];
const imports: string[] = [];
const assets: string[] = [];
for (const id of sourceIds) {
  const { file, preview } = await preparePhoto(resolve(directory, `${id}.jpeg`));
  references.push(`  ${id}: { file: "${file}", preview: "${preview}" },`);
  imports.push(`import photo${id} from "./photos/${file}" with { type: "file" };`);
  assets.push(`  ["${file}", photo${id}],`);
}

await Bun.write(
  new URL("wallpapers.generated.ts", tv),
  `export const wallpaperAssets = {\n${references.join("\n")}\n} as const;\n`,
);
await Bun.write(
  new URL("assets.generated.ts", server),
  `${imports.join("\n")}\n\nexport const assets = new Map<string, string>([\n${assets.join("\n")}\n]);\n`,
);
