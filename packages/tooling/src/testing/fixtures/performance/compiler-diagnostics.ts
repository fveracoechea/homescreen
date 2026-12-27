const root = process.cwd();
const tooling = `${root}/packages/tooling`;
const { transformAsync } = await import(Bun.resolveSync("@babel/core", tooling));
const { reactCompilerPreset } = await import(Bun.resolveSync("@vitejs/plugin-react", tooling));

interface CompilerEvent {
  kind: string;
  fnLoc?: { start: { line: number } };
  detail?: { reason?: string; description?: string; loc?: { start: { line: number } } };
}

const events: { file: string; line: number | undefined; kind: string; reason?: string }[] = [];
const sources = new Bun.Glob("apps/tv/src/**/*.{ts,tsx}").scanSync(root);
for (const file of sources) {
  if (/\.(browser|test|gen)\.tsx?$/.test(file)) continue;
  const preset = reactCompilerPreset({
    compilationMode: "infer",
    logger: {
      logEvent(_filename: string, event: CompilerEvent) {
        if (
          !["CompileSuccess", "CompileError", "CompileDiagnostic", "CompileSkip"].includes(
            event.kind,
          )
        )
          return;
        events.push({
          file,
          line: event.fnLoc?.start.line ?? event.detail?.loc?.start.line,
          kind: event.kind,
          reason: event.detail?.reason,
        });
      },
    },
  });
  await transformAsync(await Bun.file(file).text(), {
    filename: `${root}/${file}`,
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: file.endsWith(".tsx") ? ["typescript", "jsx"] : ["typescript"] },
    presets: [preset.preset],
  });
}
events.sort((one, two) => one.file.localeCompare(two.file) || (one.line ?? 0) - (two.line ?? 0));
console.log(JSON.stringify(events, null, 2));
