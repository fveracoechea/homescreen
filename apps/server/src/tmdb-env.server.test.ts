import { expect, test } from "bun:test";
import { ServerEnv } from "./tmdb-env.server";

test("TMDB server configuration requires both variables without exposing inputs", () => {
  expect(() => ServerEnv.parse({})).toThrow(
    "Invalid app-server environment: TMDB_API_ACCESS_TOKEN, TMDB_API_KEY",
  );
});

test.each([
  { TMDB_API_ACCESS_TOKEN: "", TMDB_API_KEY: "synthetic-key-sentinel" },
  { TMDB_API_KEY: "synthetic-key-sentinel" },
])("TMDB rejects an empty or missing access token %#", (environment) => {
  expect(() => ServerEnv.parse(environment)).toThrow(
    "Invalid app-server environment: TMDB_API_ACCESS_TOKEN",
  );
});

test.each([
  { TMDB_API_ACCESS_TOKEN: "synthetic-token-sentinel", TMDB_API_KEY: "" },
  { TMDB_API_ACCESS_TOKEN: "synthetic-token-sentinel" },
])("TMDB rejects an empty or missing API key %#", (environment) => {
  expect(() => ServerEnv.parse(environment)).toThrow(
    "Invalid app-server environment: TMDB_API_KEY",
  );
});

test("TMDB accepts nonempty strings without imposing undocumented credential formats", () => {
  const environment = {
    TMDB_API_ACCESS_TOKEN: "synthetic token / sentinel",
    TMDB_API_KEY: "synthetic key / sentinel",
    UNRELATED_SECRET: "synthetic-unrelated-sentinel",
  };
  expect(() => ServerEnv.parse(environment)).not.toThrow();
  const parsed = ServerEnv.parse(environment);
  expect(parsed.TMDB_API_ACCESS_TOKEN).toBe("synthetic token / sentinel");
  expect(parsed.TMDB_API_KEY).toBe("synthetic key / sentinel");
  expect(Object.keys(parsed)).toEqual(["TMDB_API_ACCESS_TOKEN", "TMDB_API_KEY"]);
});

test("empty-string validation does not mutate the supplied environment", () => {
  const environment = { TMDB_API_ACCESS_TOKEN: "", TMDB_API_KEY: "" };
  expect(() => ServerEnv.parse(environment)).toThrow(ServerEnv.ValidationError);
  expect(environment).toEqual({ TMDB_API_ACCESS_TOKEN: "", TMDB_API_KEY: "" });
});

test("the explicit TMDB startup gate fails before app-server configuration with safe output", async () => {
  const child = Bun.spawn(
    [process.execPath, "--no-env-file", "apps/server/src/status-server.ts", "--tmdb"],
    {
      env: {
        TMDB_API_ACCESS_TOKEN: "synthetic-token-sentinel",
        ...(process.env.__STRYKER_ACTIVE_MUTANT__
          ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
          : {}),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 1000,
    },
  );
  expect(await child.exited).toBe(1);
  expect(await new Response(child.stdout).text()).toBe("");
  expect(await new Response(child.stderr).text()).toBe(
    "Invalid app-server environment: TMDB_API_KEY\n",
  );
});

test.each([
  {
    args: ["--tmdb"],
    environment: {},
    diagnostic: "Invalid app-server environment: TMDB_API_ACCESS_TOKEN, TMDB_API_KEY\n",
  },
  {
    args: ["--tmdb"],
    environment: { TMDB_API_ACCESS_TOKEN: "", TMDB_API_KEY: "" },
    diagnostic: "Invalid app-server environment: TMDB_API_ACCESS_TOKEN, TMDB_API_KEY\n",
  },
  {
    args: ["--tmdb"],
    environment: {
      TMDB_API_ACCESS_TOKEN: "synthetic-token-sentinel",
      TMDB_API_KEY: "synthetic-key-sentinel",
    },
    diagnostic: "App server startup failed\n",
  },
  {
    args: [],
    environment: {},
    diagnostic: "App server startup failed\n",
  },
])("the app-server CLI preserves gated and ordinary startup separation %#", async (input) => {
  const child = Bun.spawn(
    [process.execPath, "--no-env-file", "apps/server/src/status-server.ts", ...input.args],
    {
      env: {
        ...input.environment,
        APP_SERVER_HOST_CONFIG: '{"private":"synthetic-config-sentinel"}',
        ...(process.env.__STRYKER_ACTIVE_MUTANT__
          ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
          : {}),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 1000,
    },
  );
  expect(await child.exited).toBe(1);
  expect(await new Response(child.stdout).text()).toBe("");
  expect(await new Response(child.stderr).text()).toBe(input.diagnostic);
});

test("the server-only export denies browser-context access to both TMDB credentials", async () => {
  const module = new URL("./tmdb-env.server.ts", import.meta.url).href;
  const child = Bun.spawn(
    [
      process.execPath,
      "--no-env-file",
      "--eval",
      `globalThis.window = {};
       const { ServerEnv } = await import(${JSON.stringify(module)});
       const env = ServerEnv.parse({
         TMDB_API_ACCESS_TOKEN: "synthetic-token-sentinel",
         TMDB_API_KEY: "synthetic-key-sentinel",
       });
       for (const name of ["TMDB_API_ACCESS_TOKEN", "TMDB_API_KEY"]) {
         let denied = false;
         try { env[name]; } catch { denied = true; }
         if (!denied) process.exit(1);
       }`,
    ],
    { env: {}, stdout: "pipe", stderr: "pipe", timeout: 1000 },
  );
  expect(await child.exited).toBe(0);
  expect(await new Response(child.stdout).text()).toBe("");
  expect(await new Response(child.stderr).text()).toBe("");
});
