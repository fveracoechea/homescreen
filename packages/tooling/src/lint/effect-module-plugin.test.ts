import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import config from "../../../../.oxlintrc.json";

const root = Bun.fileURLToPath(new URL("../../../../", import.meta.url));
const oxlint = Bun.fileURLToPath(
  new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")),
);
const fixtureConfig = JSON.stringify({
  ...config,
  jsPlugins: config.jsPlugins.map((plugin) => ({
    ...plugin,
    specifier: join(root, plugin.specifier),
  })),
});
const weatherService = `
import { Context, type Effect } from "effect";

export class Weather extends Context.Service<Weather, { readonly hourly: () => Effect.Effect<number> }>()(
  "homescreen/server/effect-shape/Weather",
) {}
`;

async function lintModule(files: Record<string, string>, entry: string) {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-effect-shape-"));
  const module = "apps/server/src/modules/effect-shape";
  try {
    await Bun.write(join(directory, ".oxlintrc.json"), fixtureConfig);
    for (const [name, source] of Object.entries(files)) {
      await Bun.write(join(directory, module, name), source);
    }
    const lint = Bun.spawn(
      [process.execPath, oxlint, "--threads=1", "-A", "all", "--format=agent", join(module, entry)],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const [status, stdout, stderr] = await Promise.all([
      lint.exited,
      new Response(lint.stdout).text(),
      new Response(lint.stderr).text(),
    ]);
    return { status, output: stdout + stderr };
  } finally {
    await rm(directory, { recursive: true });
  }
}

test("lint rejects a plain interface alongside a service", async () => {
  const result = await lintModule(
    { "main.ts": `${weatherService}\nexport const WeatherFeature = { format: String };` },
    "main.ts",
  );
  expect(result.status).toBe(1);
  expect(result.output).toContain("effect-module(public-service-entry)");
  expect(result.output).toContain("Export only the service and named re-exports");
});

test("lint accepts a service that re-exports its public schemas and tagged errors", async () => {
  const result = await lintModule(
    {
      "main.ts": `${weatherService}
export { ForecastUnavailable } from "./errors";

export { Forecast } from "./schemas.ts";

export type { ForecastInput } from "./schemas.ts";`,
      "errors.ts": `
import { Schema } from "effect";
export class ForecastUnavailable extends Schema.TaggedError<ForecastUnavailable>()("ForecastUnavailable", {}) {}`,
      "schemas.ts": `
import { Schema } from "effect";
export const Forecast = Schema.Number;
export type ForecastInput = number;`,
    },
    "main.ts",
  );
  expect(result).toMatchObject({ status: 0 });
});

test("lint accepts a plain feature interface that uses Effect data", async () => {
  const result = await lintModule(
    {
      "main.ts": `
import { Result } from "effect";
export const Weather = { days: () => Result.succeed(["Monday", "Tuesday"]) };`,
    },
    "main.ts",
  );
  expect(result).toMatchObject({ status: 0 });
});

test("lint rejects a service declared in a second entry", async () => {
  const result = await lintModule(
    {
      "schemas.ts": weatherService
        .replace(
          'import { Context, type Effect } from "effect";',
          'import { Service as Key } from "effect/Context";\nimport type { Effect } from "effect";',
        )
        .replace("Context.Service", "Key"),
    },
    "schemas.ts",
  );
  expect(result.status).toBe(1);
  expect(result.output).toContain("Declare the service in its module's main.ts.");
});

test("lint rejects a service entry that forwards a private implementation", async () => {
  const result = await lintModule(
    {
      "main.ts": `${weatherService}\nexport { layer } from "./implementation";`,
      "implementation.ts": "export const layer = {};",
    },
    "main.ts",
  );
  expect(result.status).toBe(1);
  expect(result.output).toContain("Export only the service and named re-exports");
});

test("lint accepts generated module files without imposing the service entry shape", async () => {
  const result = await lintModule(
    { "upstream.generated.ts": weatherService },
    "upstream.generated.ts",
  );
  expect(result).toMatchObject({ status: 0 });
});

test("lint rejects two service classes in one entry", async () => {
  const result = await lintModule(
    {
      "main.ts": `${weatherService}
export class Alerts extends Context.Service<Alerts, { readonly current: () => Effect.Effect<number> }>()(
  "homescreen/server/effect-shape/Alerts",
) {}`,
    },
    "main.ts",
  );
  expect(result.status).toBe(1);
  expect(result.output).toContain("Export one named service class from main.ts.");
});

test("lint rejects an exported service class expression alongside a plain interface", async () => {
  const result = await lintModule(
    {
      "main.ts": `${weatherService.replace("export class Weather", "export const Weather = class Weather").trim()};

export const WeatherFeature = { format: String };`,
    },
    "main.ts",
  );
  expect(result.status).toBe(1);
  expect(result.output).toContain("effect-module(public-service-entry)");
});

test("lint rejects a function-style service key exported by name alongside a plain interface", async () => {
  const result = await lintModule(
    {
      "main.ts": `
import { Service as Key } from "effect/Context";

const Weather = Key<{ readonly hourly: () => number }>("homescreen/server/effect-shape/Weather");
export { Weather as WeatherKey };

export const WeatherFeature = { format: String };`,
    },
    "main.ts",
  );
  expect(result.status).toBe(1);
  expect(result.output).toContain("effect-module(public-service-entry)");
});

test("lint rejects a service key exported as the default value", async () => {
  const result = await lintModule(
    {
      "main.ts": `
import * as Context from "effect/Context";

export default Context.Service<{ readonly hourly: () => number }>("homescreen/server/effect-shape/Weather");`,
    },
    "main.ts",
  );
  expect(result.status).toBe(1);
  expect(result.output).toContain("effect-module(public-service-entry)");
});

test("lint accepts a plain feature with a private key and an unrelated Service factory", async () => {
  const result = await lintModule(
    {
      "main.ts": `
import { Context as EffectContext } from "effect";

const Local = EffectContext.Service<{ readonly hourly: () => number }>("homescreen/server/effect-shape/Local");
const Context = { Service: (key: string) => ({ key }) };

export type { Local };

export const Weather = Context.Service(Local.key);`,
    },
    "main.ts",
  );
  expect(result).toMatchObject({ status: 0 });
});
