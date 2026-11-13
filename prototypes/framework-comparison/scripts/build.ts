import { build } from "vite";

for (const framework of ["react", "preact"]) {
  await build({
    configFile: false,
    root: `${import.meta.dir}/..`,
    base: "./",
    mode: "production",
    envDir: false,
    define: { __FRAMEWORK__: JSON.stringify(framework) },
    resolve: {
      alias: [
        { find: "#hooks", replacement: framework === "preact" ? "preact/hooks" : "react" },
        { find: "#query", replacement: `@tanstack/${framework}-query` },
        { find: "#mount", replacement: `${import.meta.dir}/../src/${framework}-entry.tsx` },
      ],
    },
    oxc: { jsx: { runtime: "automatic", importSource: framework } },
    build: {
      outDir: `dist/${framework}`,
      emptyOutDir: true,
      target: "chrome100",
      cssTarget: "chrome100",
      minify: true,
      sourcemap: false,
      rolldownOptions: {
        checks: { moduleLevelDirective: false },
        plugins: [
          {
            name: "reject-mixed-runtimes",
            generateBundle() {
              for (const id of this.getModuleIds()) {
                const forbidden =
                  framework === "preact"
                    ? /node_modules\/(react|react-dom)\//
                    : /node_modules\/preact\//;
                if (forbidden.test(id) || (framework === "preact" && /preact\/compat\//.test(id))) {
                  throw new Error(`Unexpected runtime in ${framework}: ${id}`);
                }
              }
            },
          },
        ],
      },
    },
  });
}
