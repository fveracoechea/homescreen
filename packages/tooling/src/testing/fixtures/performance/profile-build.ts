import { resolve } from "node:path";

const repo = process.cwd();
const directory = resolve(Bun.argv[2]);
const { tvConfig, tvRoot, tvEntry } = await import(
  `${repo}/packages/tooling/src/build/vite-config.ts`
);
const { StaticMedia } = await import(`${repo}/packages/tooling/src/build/static-media.ts`);
const { build } = await import(Bun.resolveSync("vite", `${repo}/packages/tooling`));

const instrumented = new Set<string>();
const functions = new Map([
  ["App", "App.tsx"],
  ["Explore", "routes/explore.tsx"],
  ["useTitles", "routes/explore.tsx"],
  ["Results", "routes/-explore/results.tsx"],
  ["Controls", "routes/-explore/controls.tsx"],
  ["PosterCard", "modules/discovery/ui/live-rail.tsx"],
  ["Recommendations", "modules/discovery/ui/recommendations.tsx"],
  ["Trending", "modules/discovery/ui/collections.tsx"],
  ["Rail", "modules/discovery/ui/live-rail.tsx"],
  ["AppTiles", "modules/launcher/ui/apps.tsx"],
]);
const currentFiles = new Map([
  ["Results", "modules/discovery/ui/explore-results.tsx"],
  ["Controls", "modules/discovery/ui/explore-controls.tsx"],
]);
for (const [name, file] of currentFiles) {
  if (await Bun.file(`${tvRoot}/src/${file}`).exists()) functions.set(name, file);
}
if (await Bun.file(`${tvRoot}/src/modules/discovery/ui/explore-pagination.ts`).exists()) {
  functions.delete("useTitles");
  functions.set("useExploreTitles", "modules/discovery/ui/explore-pagination.ts");
}
const config = tvConfig("production", "https://homescreen.veracoechea.com");
await build({
  ...config,
  resolve: { alias: [{ find: "react-dom/client", replacement: "react-dom/profiling" }] },
  plugins: [
    ...config.plugins,
    {
      name: "measure-react-work",
      enforce: "post",
      transform(text: string, id: string) {
        if (!id.startsWith(`${tvRoot}/src/`)) return;
        if (id === `${tvRoot}/src/main.tsx`) {
          const entry = text.replace(
            "render(app)",
            `render(createElement(Profiler, {id: "root", onRender: (...args) => window.evidence.commits.push(args)}, app))`,
          );
          if (entry === text) throw new Error("Cannot insert React Profiler at the packaged entry");
          return `import { createElement, Profiler } from "react";\n${entry}`;
        }
        return text.replace(
          /\bfunction (\w+)\(([^)]*)\)\s*\{/g,
          (before, name: string, parameters: string) => {
            if (id !== `${tvRoot}/src/${functions.get(name)}`) return before;
            instrumented.add(name);
            const item =
              name === "PosterCard" ? `, ${parameters.split(",")[0].trim()}.item.id` : "";
            return `${before}\nwindow.evidence.renders.push([${JSON.stringify(name)}${item}]);`;
          },
        );
      },
    },
  ],
  build: {
    outDir: directory,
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
await Bun.write(`${directory}/index.html`, Bun.file(`${tvRoot}/index.html`));
await StaticMedia.copy(directory);
const missed = [...functions.keys()].filter((name) => !instrumented.has(name));
if (missed.length) throw new Error(`No profiling counter for ${missed.join(", ")}`);
console.log([...instrumented].sort());
