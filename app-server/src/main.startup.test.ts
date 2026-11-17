import { expect, test } from "bun:test";

test.each([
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
      [process.execPath, "--no-env-file", "app-server/src/main.ts", ...args],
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
