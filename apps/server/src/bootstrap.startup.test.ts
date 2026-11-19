import { expect, test } from "bun:test";

test.each([
  {
    args: [],
    env: {},
    diagnostic: "App server startup failed\n",
  },
  {
    args: [],
    env: { APP_SERVER_CONFIG: "{synthetic-malformed-json-canary" },
    diagnostic: "App server startup failed\n",
  },
  {
    args: [],
    env: { APP_SERVER_CONFIG: "synthetic-oversized-config-canary".padEnd(65537, " ") },
    diagnostic: "App server startup failed\n",
  },
  {
    args: [],
    env: {
      APP_SERVER_HOST_CONFIG: '{"secret":"retired-host-canary"}',
      COMPANION_CONFIG: '{"secret":"retired-companion-canary"}',
    },
    diagnostic: "App server startup failed\n",
  },
  {
    args: [],
    env: {
      APP_SERVER_CONFIG: JSON.stringify({
        host: {
          hostname: "127.0.0.1",
          port: 0,
          tls: { key: "synthetic", cert: "synthetic" },
          credentials: [{ id: "fixture", sha256: "a".repeat(64) }],
          origins: [],
          entities: { primary: "sensor.synthetic_primary" },
          upstream: { origin: "http://127.0.0.1:1", token: "synthetic-status-upstream-0123456789" },
        },
        action: {
          origin: "https://forbidden.invalid",
          token: "synthetic-secret-canary",
          entity: "input_button.household",
        },
      }),
    },
    diagnostic: "App server startup failed\n",
  },
  {
    args: [],
    env: { APP_SERVER_CONFIG: '{"secret":"synthetic-startup-canary"}' },
    diagnostic: "App server startup failed\n",
  },
  {
    args: ["--tmdb"],
    env: {},
    diagnostic: "Invalid app-server environment: TMDB_API_ACCESS_TOKEN, TMDB_API_KEY\n",
  },
  {
    args: ["--tmdb"],
    env: { TMDB_API_ACCESS_TOKEN: "synthetic-only-one-key" },
    diagnostic: "Invalid app-server environment: TMDB_API_KEY\n",
  },
  {
    args: ["--tmdb"],
    env: { TMDB_API_KEY: "synthetic-only-one-key" },
    diagnostic: "Invalid app-server environment: TMDB_API_ACCESS_TOKEN\n",
  },
])(
  "the actual start command rejects invalid configuration without exposing secrets %#",
  async ({ args, env, diagnostic }) => {
    const child = Bun.spawn(
      [process.execPath, "--no-env-file", "apps/server/src/bootstrap.ts", ...args],
      {
        env: {
          ...env,
          ...(process.env.__STRYKER_ACTIVE_MUTANT__
            ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
            : {}),
        },
        stdout: "pipe",
        stderr: "pipe",
        timeout: 2000,
      },
    );
    expect(await child.exited).toBe(1);
    expect(await new Response(child.stdout).text()).toBe("");
    expect(await new Response(child.stderr).text()).toBe(diagnostic);
  },
);
