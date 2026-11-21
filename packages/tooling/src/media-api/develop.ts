import { buildDesktop } from "../build/build";
import { StaticMedia } from "../build/static-media";

await buildDesktop();
const output = "apps/tv/dist/preview";
const result = await Bun.build({
  entrypoints: ["apps/tv/src/development/local.browser.tsx"],
  outdir: output,
  naming: "main.js",
  target: "browser",
  format: "iife",
  jsx: { runtime: "automatic", importSource: "preact" },
  env: "disable",
  define: { "process.env.NODE_ENV": '"production"' },
});
if (!result.success) throw new Error("Local preview build failed");
await Bun.write(`${output}/index.html`, Bun.file("apps/tv/index.html"));
await Bun.write(`${output}/styles.css`, Bun.file("apps/tv/dist/styles.css"));
await StaticMedia.copy(output);
console.log(`Open ${Bun.pathToFileURL(`${process.cwd()}/${output}/index.html`).href}`);
