import { checkArtifacts, checkDependencies } from "./artifacts";
import { z } from "zod";
import { boundaries } from "../lint/boundaries";
import { StaticMedia } from "./static-media";

export async function buildDesktop(directory = "apps/tv/dist"): Promise<void> {
  const lock = z
    .object({ packages: z.record(z.string(), z.array(z.unknown())) })
    .parse(Bun.JSON5.parse(await Bun.file("bun.lock").text()));
  checkDependencies(Object.values(lock.packages).map((value) => z.string().parse(value[0])));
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
  const sources = new Map<string, string>();
  for (const input of Object.keys(result.metafile.inputs))
    if (!input.includes("node_modules/")) sources.set(input, await Bun.file(input).text());
  // Type-only dependencies are absent from Bun's emitted graph but still own module boundaries.
  for (const pattern of ["apps/tv/src/**/*.{ts,tsx}", "packages/contracts/src/**/*.{ts,tsx}"])
    for await (const source of new Bun.Glob(pattern).scan())
      if (!/\.(test|browser)\.tsx?$/.test(source))
        sources.set(source, await Bun.file(source).text());
  const errors = boundaries.check(sources);
  if (errors.length) throw new Error(errors.join("\n"));
  const javascript = await Bun.file(`${directory}/main.js`).text();
  checkArtifacts(Object.keys(result.metafile.inputs), javascript, [
    "HOMESCREEN_BROWSER_CREDENTIAL_CANARY",
  ]);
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
  await StaticMedia.copy(directory);
  await Bun.write(`${directory}/metafile.json`, JSON.stringify(result.metafile, null, 2));
}

if (import.meta.main) {
  await buildDesktop();
  console.log("Built desktop preview in apps/tv/dist/index.html");
}
