import { Schema } from "effect";
import { realpath, lstat } from "node:fs/promises";

interface SetupInput {
  fileUrl: string;
  directory: string;
  home: string;
  artifacts: string;
}

interface SetupResult {
  url: string;
  run(view: Bun.WebView): Promise<void>;
  stop(): void | Promise<void>;
}

type SetupScenario = (input: SetupInput) => Promise<SetupResult>;

const SourcePath = Schema.String.check(
  Schema.isPattern(/^apps\/tv\/src\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.browser\.tsx$/),
);
const FixturePath = Schema.String.check(
  Schema.isPattern(/^packages\/tooling\/src\/testing\/fixtures\/[a-z]+(?:-[a-z]+)*\.ts$/),
);
const ScenarioDeclaration = Schema.Struct({
  name: Schema.String.check(Schema.isPattern(/^[a-z]+(?:-[a-z0-9]+)*$/), Schema.isMaxLength(80)),
  source: SourcePath,
  setup: Schema.declare((value): value is SetupScenario => typeof value === "function", {
    expected: "a browser scenario setup function",
  }),
});

export type BrowserScenario = typeof ScenarioDeclaration.Type;

const decodeScenarioPaths = Schema.decodeUnknownSync(
  Schema.Array(Schema.String).check(Schema.isMaxLength(64)),
);
const decodeScenarioModule = Schema.decodeUnknownSync(
  Schema.Struct({
    scenarios: Schema.Array(ScenarioDeclaration).check(Schema.isBetweenLength(1, 128)),
  }),
);

export async function validateFixturePath(path: string, kind: "host" | "browser") {
  Schema.decodeUnknownSync(kind === "host" ? FixturePath : SourcePath)(path);
  const root = await realpath(".");
  const resolved = await realpath(path);
  if (resolved !== `${root}/${path}` || !(await lstat(path)).isFile())
    throw new Error(`Fixture must be a regular in-repository file: ${path}`);
}

export async function loadScenarios(paths: readonly string[]) {
  decodeScenarioPaths(paths);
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
    const declarations = decodeScenarioModule(imported);
    for (const scenario of declarations.scenarios) {
      await validateFixturePath(scenario.source, "browser");
      if (names.has(scenario.name)) throw new Error(`Duplicate browser scenario: ${scenario.name}`);
      if (scenarios.length >= 128) throw new Error("Browser scenario limit exceeded");
      names.add(scenario.name);
      scenarios.push({ module: path, scenario });
    }
  }
  return scenarios;
}
