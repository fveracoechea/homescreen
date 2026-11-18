import { z } from "zod";
// Bun has no canonical-path or file metadata API.
import { realpath, lstat } from "node:fs/promises";

export interface BrowserScenario {
  name: string;
  source: string;
  setup(input: { fileUrl: string; directory: string; home: string; artifacts: string }): Promise<{
    url: string;
    run(view: Bun.WebView): Promise<void>;
    stop(): void | Promise<void>;
  }>;
}

const sourcePath = z
  .string()
  .regex(/^apps\/tv\/src\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.browser\.tsx$/);
const fixturePath = z
  .string()
  .regex(/^packages\/tooling\/src\/testing\/fixtures\/[a-z]+(?:-[a-z]+)*\.ts$/);
const declaration = z.object({
  name: z
    .string()
    .regex(/^[a-z]+(?:-[a-z0-9]+)*$/)
    .max(80),
  source: sourcePath,
  setup: z.custom<BrowserScenario["setup"]>((value) => typeof value === "function"),
});

export async function validateFixturePath(path: string, kind: "host" | "browser") {
  (kind === "host" ? fixturePath : sourcePath).parse(path);
  const root = await realpath(".");
  const resolved = await realpath(path);
  if (resolved !== `${root}/${path}` || !(await lstat(path)).isFile())
    throw new Error(`Fixture must be a regular in-repository file: ${path}`);
}

export async function loadScenarios(paths: readonly string[]) {
  z.array(z.string()).max(64).parse(paths);
  const scenarios: { module: string; scenario: BrowserScenario }[] = [];
  const names = new Set([
    "product",
    "overview",
    "settings",
    "unknown",
    "button",
    "compatibility",
    "storage-write",
    "storage-read",
    "untrusted",
    "failure",
    "timeout",
    "tls",
  ]);
  for (const path of paths) {
    await validateFixturePath(path, "host");
    const imported: unknown = await import(`${process.cwd()}/${path}`);
    const declarations = z
      .object({ scenarios: z.array(declaration).min(1).max(128) })
      .parse(imported);
    for (const scenario of declarations.scenarios) {
      // Stryker disable next-line StringLiteral: Any non-host selector uses the same browser-path validator.
      await validateFixturePath(scenario.source, "browser");
      if (names.has(scenario.name)) throw new Error(`Duplicate browser scenario: ${scenario.name}`);
      if (scenarios.length >= 128) throw new Error("Browser scenario limit exceeded");
      names.add(scenario.name);
      scenarios.push({ module: path, scenario });
    }
  }
  return scenarios;
}
