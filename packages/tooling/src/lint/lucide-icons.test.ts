import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { WorkspaceFixture } from "../testing/workspace";

const directory = await mkdtemp("/tmp/opencode/lucide-icons-");
await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
await Bun.write(`${directory}/package.json`, Bun.file("package.json"));
for await (const file of new Bun.Glob("*.ts").scan("packages/tooling/src/lint")) {
  if (!file.endsWith(".test.ts"))
    await Bun.write(
      `${directory}/packages/tooling/src/lint/${file}`,
      Bun.file(`packages/tooling/src/lint/${file}`),
    );
}
afterAll(() => rm(directory, { recursive: true, force: true }));

async function lint(codes: string[]) {
  for (const [index, code] of codes.entries())
    await Bun.write(`${directory}/apps/tv/src/lucide-probe-${index}.ts`, code);
  const child = Bun.spawn([process.execPath, "--no-env-file", "run", "lint"], {
    cwd: directory,
    env: { ...process.env, CI: "true" },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 15000,
  });
  const [stdout, stderr, exit] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  expect(child.signalCode, stdout + stderr).toBeNull();
  for (const index of codes.keys()) await rm(`${directory}/apps/tv/src/lucide-probe-${index}.ts`);
  return { output: stdout + stderr, exit };
}

test("public lint rejects unsuffixed local values, catalog imports, and value re-exports", async () => {
  const result = await lint([
    `import { Home, ClockIcon as Clock, HomeIcon as HomeIconButton } from 'lucide-preact'; export { Home, Clock, HomeIconButton };`,
    `/* oxlint-disable import/default -- Probe the dedicated Lucide diagnostic through public lint. */
     import Catalog from 'lucide-preact'; export { Catalog };`,
    `import * as CatalogIcon from 'lucide-preact'; export { CatalogIcon };`,
    `export const load = () => import('lucide-preact');`,
    `export { HomeIcon as House } from 'lucide-preact';`,
    `/* oxlint-disable oxc/no-barrel-file -- Probe the dedicated Lucide diagnostic through public lint. */
     export * from 'lucide-preact';`,
  ]);
  expect(result.exit, result.output).not.toBe(0);
  expect(result.output).toContain("homescreen/lucide-icons");
  expect(result.output.match(/homescreen\/lucide-icons/g), result.output).toHaveLength(8);
  expect(result.output).toContain("Lucide icon value bindings must end with Icon");
  expect(result.output).toContain("Import Lucide icons as named values ending with Icon");
  expect(result.output).toContain("apps/tv/src/lucide-probe-0.ts");
  expect(result.output).toContain("CODING_STANDARDS.md");
}, 30000);

test("public lint accepts canonical suffixes, suffixed aliases, and type-only imports", async () => {
  const result = await lint([
    `
    import { HomeIcon, ClockIcon, SettingsIcon, Home as HouseIcon, type LucideProps } from 'lucide-preact';
    import { z as unrelated } from 'zod';
    export { z as unrelatedExport } from 'zod';
    export { HomeIcon, ClockIcon, SettingsIcon, HouseIcon, unrelated };
    export type { LucideProps };
    export type { LucideIcon } from 'lucide-preact';
    export { type IconNode, type LucideProps as GlyphProps } from 'lucide-preact';
  `,
    `import type { IconNode } from 'lucide-preact'; export type { IconNode };`,
    `import type * as LucideTypes from 'lucide-preact'; export type Props = LucideTypes.LucideProps;`,
    `import { type icons as CatalogTypes, HomeIcon as GlyphIcon } from 'lucide-preact'; export type Catalog = typeof CatalogTypes; export { GlyphIcon };`,
  ]);
  expect(result.exit, result.output).toBe(0);
  expect(result.output).not.toContain("homescreen/lucide-icons");
  const standards = await Bun.file("CODING_STANDARDS.md").text();
  expect(standards).toContain("local binding ends with `Icon`");
  expect(standards).toContain("type-only imports are exempt");
}, 30000);

test("public lint rejects the imported catalog identity and every value re-export", async () => {
  const result = await lint([
    `import { icons as CatalogIcon, HomeIcon, type LucideProps } from 'lucide-preact'; export { CatalogIcon, HomeIcon }; export type { LucideProps };`,
    `import { icons as GlyphIcon } from 'lucide-preact'; export { GlyphIcon };`,
    `export { SettingsIcon } from 'lucide-preact';`,
    `export { SettingsIcon as CogIcon } from 'lucide-preact';`,
    `export { type IconNode, HomeIcon as HouseIcon } from 'lucide-preact';`,
    `/* oxlint-disable oxc/no-barrel-file -- Probe the dedicated Lucide diagnostic through public lint. */
     export * as CatalogIcon from 'lucide-preact';`,
  ]);
  expect(result.exit, result.output).not.toBe(0);
  expect(result.output.match(/homescreen\/lucide-icons/g), result.output).toHaveLength(6);
  for (const index of [0, 1, 2, 3, 4, 5])
    expect(result.output).toContain(`apps/tv/src/lucide-probe-${index}.ts`);
  expect(result.output).toContain("value re-exports are not allowed");
}, 30000);
