const cwd = process.cwd();
const { startDev } = await import(`${cwd}/packages/tooling/src/build/dev.ts`);
const server = await startDev(0);
try {
  const index = await fetch(server.url).then((response) => response.text());
  if (!index.includes('type="module" src="/src/entry.ts"'))
    throw new Error("Preview entry is not a Vite module");
  const css = await fetch(new URL("src/styles.css?direct", server.url));
  if (!css.ok || !(await css.text()).includes("--wallpaper-text-shadow"))
    throw new Error("Preview stylesheet did not pass through the existing CSS pipeline");
  for (const path of ["src/App.tsx", "src/modules/launcher/ui/use-launch.ts"]) {
    const response = await fetch(new URL(path, server.url));
    const source = await response.text();
    if (!response.ok || !/compiler-runtime/.test(source))
      throw new Error(`Preview did not compile ${path}`);
    console.log(`Compiled in preview: ${path}`);
  }
} finally {
  await server.stop();
}
