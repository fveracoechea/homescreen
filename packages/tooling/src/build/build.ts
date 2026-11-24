import { StaticMedia } from "./static-media";

export async function buildDesktop(directory = "apps/tv/dist"): Promise<void> {
  const result = await Bun.build({
    entrypoints: ["apps/tv/src/main.tsx"],
    outdir: directory,
    target: "browser",
    format: "iife",
    splitting: false,
    jsx: { runtime: "automatic", importSource: "preact" },
    env: "disable",
    define: { "process.env.NODE_ENV": '"production"' },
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
  await buildDesktop();
  console.log("Built desktop preview in apps/tv/dist/index.html");
}
