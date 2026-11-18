import { expect, test } from "bun:test";
import { AppServerEnv } from "./env.server";
import { AppConfig } from "./config";
import { configuration } from "./modules/access/security.fixture";

test("APP_SERVER_CONFIG is bounded and redacts malformed or missing configuration", () => {
  const previous = Bun.env.APP_SERVER_CONFIG;
  const input = { host: configuration("http://127.0.0.1:1234") };
  const diagnostic = "Invalid app server configuration";
  try {
    for (const raw of ["", "{synthetic-canary", " ".repeat(65537)]) {
      Bun.env.APP_SERVER_CONFIG = raw;
      expect(() => AppServerEnv.read()).toThrow(diagnostic);
    }
    delete Bun.env.APP_SERVER_CONFIG;
    expect(() => AppServerEnv.read()).toThrow(diagnostic);
    const raw = JSON.stringify(input);
    Bun.env.APP_SERVER_CONFIG = raw.padEnd(65536, " ");
    expect(() => AppServerEnv.read()).not.toThrow();
    expect(AppServerEnv.read()).toEqual(AppConfig.parse(input));
    Bun.env.APP_SERVER_CONFIG += " ";
    expect(() => AppServerEnv.read()).toThrow(diagnostic);
  } finally {
    if (previous === undefined) delete Bun.env.APP_SERVER_CONFIG;
    else Bun.env.APP_SERVER_CONFIG = previous;
  }
});

test("only the strict app root shape supplies configuration; retired variables never provide fallback", () => {
  const previousApp = Bun.env.APP_SERVER_CONFIG;
  const previousHost = Bun.env.APP_SERVER_HOST_CONFIG;
  const previousCompanion = Bun.env.COMPANION_CONFIG;
  try {
    const host = configuration("http://127.0.0.1:1234");
    Bun.env.APP_SERVER_HOST_CONFIG = JSON.stringify(host);
    Bun.env.COMPANION_CONFIG = JSON.stringify(host);
    delete Bun.env.APP_SERVER_CONFIG;
    expect(() => AppServerEnv.read()).toThrow("Invalid app server configuration");
    for (const input of [host, { host, extra: "synthetic-secret-canary" }, { host: undefined }]) {
      Bun.env.APP_SERVER_CONFIG = JSON.stringify(input);
      expect(() => AppServerEnv.read()).toThrow("Invalid app server configuration");
    }
    Bun.env.APP_SERVER_CONFIG = JSON.stringify({ host });
    expect(AppServerEnv.read()).toEqual(AppConfig.parse({ host }));
  } finally {
    if (previousHost === undefined) delete Bun.env.APP_SERVER_HOST_CONFIG;
    else Bun.env.APP_SERVER_HOST_CONFIG = previousHost;
    if (previousApp === undefined) delete Bun.env.APP_SERVER_CONFIG;
    else Bun.env.APP_SERVER_CONFIG = previousApp;
    if (previousCompanion === undefined) delete Bun.env.COMPANION_CONFIG;
    else Bun.env.COMPANION_CONFIG = previousCompanion;
  }
});
