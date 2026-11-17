import { buildDesktop } from "../build/build";

await buildDesktop();
const favorites = process.argv.includes("--favorites");
const lists = process.argv.includes("--lists");
const tv = process.argv.includes("--tv");
const catalog = process.argv.includes("--catalog");
const account = process.argv.includes("--account");
const v4 = process.argv.includes("--v4-account-lists");
const output = v4
  ? "dist/v4-account-lists"
  : account
    ? "dist/account"
    : catalog
      ? "dist/movie-catalog"
      : tv
        ? "dist/tv"
        : lists
          ? "dist/lists"
          : favorites
            ? "dist/favorites"
            : "dist/movie";
const result = await Bun.build({
  entrypoints: [
    v4
      ? "src/development/account-lists.browser.tsx"
      : account
        ? "src/development/account.browser.tsx"
        : catalog
          ? "src/development/movie-catalog.browser.tsx"
          : tv
            ? "src/development/tv.browser.tsx"
            : lists
              ? "src/development/lists.browser.tsx"
              : favorites
                ? "src/development/favorites.browser.tsx"
                : "src/development/movie.browser.tsx",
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
await Bun.write(`${output}/index.html`, Bun.file("index.html"));
await Bun.write(`${output}/styles.css`, Bun.file("dist/styles.css"));
console.log(
  `Open ${Bun.pathToFileURL(`${process.cwd()}/${output}/index.html`)}. Deliver the mock response to finish the delayed read.`,
);
