import { expect, test } from "bun:test";
import { AppConfig } from "./config";

const host = {
  hostname: "127.0.0.1",
  port: 0,
  tls: { key: "synthetic", cert: "synthetic" },
  credentials: [{ id: "fixture", sha256: "a".repeat(64) }],
  origins: [],
  entities: { primary: "sensor.synthetic_primary" },
  upstream: { origin: "http://127.0.0.1:1", token: "synthetic-status-upstream-0123456789" },
};
test("app configuration preserves secret-independent defaults and validates action before startup", () => {
  expect(AppConfig.parse({ host }).action).toBeUndefined();
  expect(AppConfig.parse({ host }).recommendations).toBeUndefined();
  const action = {
    origin: "http://127.0.0.1:1",
    token: "synthetic-action-upstream-secret",
    entity: "input_button.synthetic_primary",
  };
  expect(AppConfig.parse({ host, action }).action?.entity).toBe("input_button.synthetic_primary");
  for (const invalid of [
    { host, action: {} },
    { host, action: { ...action, service: "other" } },
    { host, recommendations: {} },
    { host, extra: true },
    { host: {} },
  ])
    expect(() => AppConfig.parse(invalid)).toThrow("Invalid app server configuration");
});
