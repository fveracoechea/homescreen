import { buildDesktop } from "../build/build";

await buildDesktop();
const favorites = process.argv.includes("--favorites");
const lists = process.argv.includes("--lists");
const tv = process.argv.includes("--tv");
const catalog = process.argv.includes("--catalog");
const account = process.argv.includes("--account");
const v4 = process.argv.includes("--v4-account-lists");
const output = v4
  ? "apps/tv/dist/v4-account-lists"
  : account
    ? "apps/tv/dist/account"
    : catalog
      ? "apps/tv/dist/movie-catalog"
      : tv
        ? "apps/tv/dist/tv"
        : lists
          ? "apps/tv/dist/lists"
          : favorites
            ? "apps/tv/dist/favorites"
            : "apps/tv/dist/movie";
const result = await Bun.build({
  entrypoints: [
    v4
      ? "apps/tv/src/development/account-lists.browser.tsx"
      : account
        ? "apps/tv/src/development/account.browser.tsx"
        : catalog
          ? "apps/tv/src/development/movie-catalog.browser.tsx"
          : tv
            ? "apps/tv/src/development/tv.browser.tsx"
            : lists
              ? "apps/tv/src/development/lists.browser.tsx"
              : favorites
                ? "apps/tv/src/development/favorites.browser.tsx"
                : "apps/tv/src/development/movie.browser.tsx",
  ],
  outdir: output,
  naming: "main.js",
  target: "browser",
  format: "iife",
  splitting: false,
  jsx: { runtime: "automatic", importSource: "preact" },
  env: "disable",
  define: { "process.env.NODE_ENV": '"production"' },
});
if (!result.success) throw new Error("Movie developer build failed");
await Bun.write(`${output}/index.html`, Bun.file("apps/tv/index.html"));
await Bun.write(`${output}/styles.css`, Bun.file("apps/tv/dist/styles.css"));
console.log(
  `Open ${Bun.pathToFileURL(`${process.cwd()}/${output}/index.html`)}. Deliver the mock response to finish the delayed read.`,
);
