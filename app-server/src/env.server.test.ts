import { expect, test } from "bun:test";
import { AppServerEnv } from "./env.server";
import { HostConfig } from "./host-config";
import { AppConfig } from "./config";
import { configuration } from "./modules/access/security.fixture";

test.each([
  {
    name: "APP_SERVER_HOST_CONFIG",
    read: () => AppServerEnv.readHost(),
    parse: (input: unknown) => HostConfig.parse(input),
    input: configuration("http://127.0.0.1:1234"),
    diagnostic: "Invalid app server host configuration",
  },
  {
    name: "APP_SERVER_CONFIG",
    read: () => AppServerEnv.read(),
    parse: (input: unknown) => AppConfig.parse(input),
    input: { host: configuration("http://127.0.0.1:1234") },
    diagnostic: "Invalid app server configuration",
  },
])("$name is bounded and redacts malformed or missing configuration", (entry) => {
  const previous = Bun.env[entry.name];
  try {
    for (const raw of ["", "{synthetic-canary", " ".repeat(65537)]) {
      Bun.env[entry.name] = raw;
      expect(() => entry.read()).toThrow(entry.diagnostic);
    }
    delete Bun.env[entry.name];
    expect(() => entry.read()).toThrow(entry.diagnostic);
    const raw = JSON.stringify(entry.input);
    Bun.env[entry.name] = raw.padEnd(65536, " ");
    expect(() => entry.read()).not.toThrow();
    expect(entry.read()).toEqual(entry.parse(entry.input));
    Bun.env[entry.name] += " ";
    expect(() => entry.read()).toThrow(entry.diagnostic);
  } finally {
    if (previous === undefined) delete Bun.env[entry.name];
    else Bun.env[entry.name] = previous;
  }
});

test("the host-only and Hono configuration shapes cannot substitute for one another", () => {
  const previousHost = Bun.env.APP_SERVER_HOST_CONFIG;
  const previousApp = Bun.env.APP_SERVER_CONFIG;
  try {
    const host = configuration("http://127.0.0.1:1234");
    Bun.env.APP_SERVER_HOST_CONFIG = JSON.stringify({ host });
    Bun.env.APP_SERVER_CONFIG = JSON.stringify(host);
    expect(() => AppServerEnv.readHost()).toThrow("Invalid app server host configuration");
    expect(() => AppServerEnv.read()).toThrow("Invalid app server configuration");
  } finally {
    if (previousHost === undefined) delete Bun.env.APP_SERVER_HOST_CONFIG;
    else Bun.env.APP_SERVER_HOST_CONFIG = previousHost;
    if (previousApp === undefined) delete Bun.env.APP_SERVER_CONFIG;
    else Bun.env.APP_SERVER_CONFIG = previousApp;
  }
});
