import { expect, test } from "bun:test";
import { Config } from "./main";
import { configuration } from "../access/security.fixture";

test("missing configuration fails closed without reflecting secrets", () => {
  expect(() => Config.parse({ host: undefined })).toThrow("Invalid app server configuration");
  expect(() => Config.parse({ host: { token: "synthetic-canary" } })).toThrow(
    "Invalid app server configuration",
  );
});

test("explicit loopback configuration supplies bounded upstream defaults", () => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() => Config.parse({ host: input })).not.toThrow();
  expect(Config.parse({ host: input }).host.entities).toEqual({
    primary: "sensor.synthetic_primary",
  });
  expect(
    Config.parse({
      host: {
        ...input,
        upstream: { origin: input.upstream.origin, token: input.upstream.token },
      },
    }).host.upstream,
  ).toEqual({
    origin: "http://127.0.0.1:1234",
    token: input.upstream.token,
    totalMs: 1000,
    bodyMs: 500,
  });
});

test("HTTPS upstream and explicit trust configuration are accepted without path or credentials", () => {
  const input = configuration("https://synthetic.invalid");
  expect(() =>
    Config.parse({ host: { ...input, upstream: { ...input.upstream, ca: "synthetic-ca" } } }),
  ).not.toThrow();
});

test.each([
  { id: "!fixture" },
  { id: "fixture!" },
  { sha256: `!${"a".repeat(64)}` },
  { sha256: `${"a".repeat(64)}!` },
])("credential boundaries reject prefix and suffix injection %#", (change) => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() => Config.parseCredentials([{ ...input.credentials[0], ...change }])).toThrow(
    "Invalid app server host configuration",
  );
});

test("credential parsing supports explicit identifiers but rejects duplicates", () => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() => Config.parseCredentials(input.credentials)).not.toThrow();
  expect(Config.parseCredentials(input.credentials)).toEqual(input.credentials);
  expect(() =>
    Config.parseCredentials([...input.credentials, { id: "second", sha256: "b".repeat(64) }]),
  ).not.toThrow();
  expect(() => Config.parseCredentials([...input.credentials, ...input.credentials])).toThrow(
    "Invalid app server host configuration",
  );
});

test.each([
  { hostname: "0.0.0.0" },
  { port: -1 },
  { port: 65536 },
  { port: 0.5 },
  { ingressMs: 24 },
  { ingressMs: 1001 },
  { socketMs: 99 },
  { socketMs: 6001 },
  { tls: {} },
  { tls: { key: "", cert: "" } },
  { credentials: [] },
  { credentials: [{ id: "a", sha256: "x" }] },
  { origins: ["*"] },
  { origins: ["http://lan.invalid"] },
  { origins: ["https://development.invalid/path"] },
  { entities: { primary: "light.real_entity" } },
  { entities: { primary: "xsensor.synthetic_primary" } },
  { entities: { primary: "sensor.synthetic_a/other" } },
  { entities: { primary: "sensor.synthetic_a", extra: "sensor.synthetic_b" } },
  { upstream: { origin: "http://lan.invalid", token: "synthetic" } },
  { extra: "synthetic-canary" },
])("unsafe or incomplete configuration fails closed %#", (change) => {
  expect(() =>
    Config.parse({ host: { ...configuration("http://127.0.0.1:1234"), ...change } }),
  ).toThrow("Invalid app server configuration");
});

test("duplicate credential identifiers cannot make rotation ambiguous", () => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() =>
    Config.parse({ host: { ...input, credentials: [...input.credentials, ...input.credentials] } }),
  ).toThrow("Invalid app server configuration");
});

test.each([
  { origin: "https://user:password@host.invalid" },
  { origin: "https://host.invalid/" },
  { origin: "invalid-synthetic-canary" },
  { origin: "ftp://127.0.0.1" },
  { token: "" },
  { token: "x\r\ny" },
  { token: `!${"x".repeat(32)}` },
  { token: `${"x".repeat(32)}!` },
  { ca: "" },
  { totalMs: 0 },
  { totalMs: 5001 },
  { bodyMs: 0 },
  { bodyMs: 2001 },
])("invalid upstream configuration is rejected %#", (change) => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() =>
    Config.parse({ host: { ...input, upstream: { ...input.upstream, ...change } } }),
  ).toThrow("Invalid app server configuration");
});
