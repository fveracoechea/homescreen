// Vite interprets relative output directories from the app root, not the caller's directory.
import { resolve } from "node:path";
import { build } from "vite";
import { StaticMedia } from "./static-media";
import { tvConfig, tvEntry, tvRoot } from "./vite-config";

interface BuildOptions {
  mode?: "development" | "production";
  apiUrl?: string;
}

const gzipBudget = 256 * 1024;

function apiOrigin(value: string): string {
  if (!value) return "";
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("TV_API_URL must be an HTTP(S) origin without credentials, path or query");
  return url.origin;
}

export async function buildDesktop(
  directory = "apps/tv/dist",
  {
    mode = "development",
    apiUrl = mode === "production" ? "https://homescreen.veracoechea.com" : "",
  }: BuildOptions = {},
): Promise<void> {
  await build({
    ...tvConfig(mode, apiOrigin(apiUrl)),
    build: {
      outDir: resolve(directory),
      emptyOutDir: false,
      copyPublicDir: false,
      target: "chrome94",
      lib: {
        entry: tvRoot + tvEntry,
        formats: ["iife"],
        name: "Homescreen",
        fileName: () => "main.js",
        cssFileName: "styles",
      },
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  const bundle = await Bun.file(`${directory}/main.js`).bytes();
  const gzipBytes = Bun.gzipSync(bundle, { level: 9 }).byteLength;
  if (gzipBytes > gzipBudget)
    throw new Error(`TV main.js is ${gzipBytes} bytes gzipped; budget is ${gzipBudget} bytes`);
  await Bun.write(`${directory}/index.html`, Bun.file(`${tvRoot}/index.html`));
  await Bun.write(`${directory}/appinfo.json`, Bun.file(`${tvRoot}/webos/appinfo.json`));
  await Bun.write(`${directory}/icon.png`, Bun.file(`${tvRoot}/webos/icon.png`));
  await StaticMedia.copy(directory);
}

if (import.meta.main) {
  const mode = Bun.argv.includes("--production") ? "production" : "development";
  const directory = Bun.env.TV_OUT_DIR ?? "apps/tv/dist";
  await buildDesktop(directory, {
    mode,
    ...(Bun.env.TV_API_URL ? { apiUrl: Bun.env.TV_API_URL } : {}),
  });
  console.log(`Built ${mode} TV app in ${directory}/index.html`);
}
