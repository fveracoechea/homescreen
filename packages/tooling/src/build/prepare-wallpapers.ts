import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const sourceIds = [28350221, 417222, 36638154, 30626339, 30814735];
const nordIds = [30611608, 247569, 19381043, 35920403, 101529];
const server = new URL("../../../../apps/server/src/modules/wallpapers/", import.meta.url);
const tv = new URL("../../../../apps/tv/src/design-tokens/", import.meta.url);

async function preparePhoto(path: string, compactPreview = false) {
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
  const image = new Bun.Image(bytes);
  const preview = compactPreview
    ? `data:image/png;base64,${await image.resize(16, 9).png().toBase64()}`
    : await image.placeholder();
  await Bun.write(new URL(`photos/${file}`, server), bytes);
  console.log(`${path}: ${width}×${height} → ${file} (${bytes.byteLength} bytes)`);
  return { file, preview };
}

async function gradeNord(source: string, scratch: string) {
  const inputs = [];
  for (const id of nordIds) {
    const png = join(scratch, `${id}.png`);
    await Bun.file(resolve(source, `${id}.jpeg`))
      .image()
      .png()
      .write(png);
    inputs.push(png);
  }
  const output = join(scratch, "nord");
  await mkdir(output);
  const graded = Bun.spawnSync(
    [
      "nix",
      "run",
      "github:ozwaldorf/lutgen-rs",
      "--",
      "apply",
      "-p",
      "nord",
      "-P",
      "-o",
      output,
      ...inputs,
    ],
    { stdout: "inherit", stderr: "inherit" },
  );
  if (graded.exitCode !== 0) throw new Error("Cannot apply the Nord palette");
  return output;
}

const directory = Bun.argv[2];
if (!directory || Bun.argv.length !== 3) {
  console.error("Usage: bun run wallpapers:prepare <directory containing the source Pexels JPEGs>");
  process.exit(1);
}

const references: string[] = [];
const imports: string[] = [];
const assets: string[] = [];

function addReference(id: number, file: string, preview: string) {
  references.push(`  ${id}: { file: "${file}", preview: "${preview}" },`);
  imports.push(`import photo${id} from "./photos/${file}" with { type: "file" };`);
  assets.push(`  ["${file}", photo${id}],`);
}

const scratch = await mkdtemp(join(tmpdir(), "homescreen-wallpaper-grade-"));
try {
  const nord = await gradeNord(directory, scratch);
  for (const id of sourceIds) {
    const { file, preview } = await preparePhoto(resolve(directory, `${id}.jpeg`));
    addReference(id, file, preview);
  }
  for (const id of nordIds) {
    const { file, preview } = await preparePhoto(join(nord, `${id}.png`), true);
    addReference(id, file, preview);
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}

await Bun.write(
  new URL("wallpapers.generated.ts", tv),
  `export const wallpaperAssets = {\n${references.join("\n")}\n} as const;\n`,
);
await Bun.write(
  new URL("assets.generated.ts", server),
  `${imports.join("\n")}\n\nexport const assets = new Map<string, string>([\n${assets.join("\n")}\n]);\n`,
);
