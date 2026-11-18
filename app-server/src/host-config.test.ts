import { expect, test } from "bun:test";
import { HostConfig } from "./host-config";
import { configuration } from "./modules/access/security.fixture";

test("missing configuration fails closed without reflecting secrets", () => {
  expect(() => HostConfig.parse(undefined)).toThrow("Invalid app server host configuration");
  expect(() => HostConfig.parse({ token: "synthetic-canary" })).toThrow(
    "Invalid app server host configuration",
  );
});

test("explicit loopback configuration supplies bounded upstream defaults", () => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() => HostConfig.parse(input)).not.toThrow();
  expect(HostConfig.parse(input).entities).toEqual({ primary: "sensor.synthetic_primary" });
  expect(
    HostConfig.parse({
      ...input,
      upstream: { origin: input.upstream.origin, token: input.upstream.token },
    }).upstream,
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
    HostConfig.parse({ ...input, upstream: { ...input.upstream, ca: "synthetic-ca" } }),
  ).not.toThrow();
});

test.each([
  { id: "!fixture" },
  { id: "fixture!" },
  { sha256: `!${"a".repeat(64)}` },
  { sha256: `${"a".repeat(64)}!` },
])("credential boundaries reject prefix and suffix injection %#", (change) => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() => HostConfig.parseCredentials([{ ...input.credentials[0], ...change }])).toThrow(
    "Invalid app server host configuration",
  );
});

test("credential parsing supports explicit identifiers but rejects duplicates", () => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() => HostConfig.parseCredentials(input.credentials)).not.toThrow();
  expect(HostConfig.parseCredentials(input.credentials)).toEqual(input.credentials);
  expect(() =>
    HostConfig.parseCredentials([...input.credentials, { id: "second", sha256: "b".repeat(64) }]),
  ).not.toThrow();
  expect(() => HostConfig.parseCredentials([...input.credentials, ...input.credentials])).toThrow(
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
  expect(() => HostConfig.parse({ ...configuration("http://127.0.0.1:1234"), ...change })).toThrow(
    "Invalid app server host configuration",
  );
});

test("duplicate credential identifiers cannot make rotation ambiguous", () => {
  const input = configuration("http://127.0.0.1:1234");
  expect(() =>
    HostConfig.parse({ ...input, credentials: [...input.credentials, ...input.credentials] }),
  ).toThrow("Invalid app server host configuration");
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
  expect(() => HostConfig.parse({ ...input, upstream: { ...input.upstream, ...change } })).toThrow(
    "Invalid app server host configuration",
  );
});
