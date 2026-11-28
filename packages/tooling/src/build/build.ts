import { StaticMedia } from "./static-media";

interface BuildOptions {
  mode?: "development" | "production";
  apiUrl?: string;
}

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
  const origin = apiOrigin(apiUrl);
  const result = await Bun.build({
    entrypoints: ["apps/tv/src/main.tsx"],
    outdir: directory,
    target: "browser",
    format: "iife",
    splitting: false,
    jsx: { runtime: "automatic", importSource: "preact" },
    env: "disable",
    define: {
      "process.env.NODE_ENV": '"production"',
      __HOMESCREEN_MODE__: JSON.stringify(mode),
      __HOMESCREEN_API_URL__: JSON.stringify(origin),
    },
    minify: true,
    metafile: true,
  });
  if (!result.success || !result.metafile) throw new Error("Desktop JavaScript build failed");
  const css = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.resolve("tailwindcss/lib/cli.js")),
      "--input",
      "apps/tv/src/styles.css",
      "--output",
      `${directory}/styles.css`,
      "--content",
      "apps/tv/src/**/*.{ts,tsx}",
      "--minify",
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  const [exit, output] = await Promise.all([css.exited, new Response(css.stderr).text()]);
  if (exit !== 0) throw new Error(`Desktop CSS build failed: ${output}`);
  await Bun.write(`${directory}/index.html`, Bun.file("apps/tv/index.html"));
  await Bun.write(`${directory}/appinfo.json`, Bun.file("apps/tv/webos/appinfo.json"));
  await Bun.write(`${directory}/icon.png`, Bun.file("apps/tv/webos/icon.png"));
  await StaticMedia.copy(directory);
  await Bun.write(`${directory}/metafile.json`, JSON.stringify(result.metafile, null, 2));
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
