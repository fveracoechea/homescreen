import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/preact-query";
import { HomeControl } from "./main";
import { z } from "zod";

const client = new QueryClient();
const valid = {
  mode: "synthetic",
  origin: "https://127.0.0.1:4443",
  credential: "a." + "x".repeat(32),
};

test("validation disables Zod compilation before shared object schemas are used", () => {
  expect(z.config().jitless).toBe(true);
  expect(() => HomeControl.createScope(client, valid).dispose()).not.toThrow();
  expect(() =>
    HomeControl.createScope(client, {
      ...valid,
      credential: "desktop." + "x".repeat(32),
    }).dispose(),
  ).not.toThrow();
});

test.each([
  undefined,
  null,
  {},
  { ...valid, mode: "production" },
  { ...valid, origin: "http://127.0.0.1:4443" },
  { ...valid, origin: "https://localhost:4443" },
  { ...valid, origin: "https://192.168.1.1" },
  { ...valid, origin: "https://127.0.0.1/" },
  { ...valid, origin: "https://127.0.0.1?secret=canary" },
  { ...valid, origin: "https://x:secret@127.0.0.1" },
  { ...valid, credential: "" },
  { ...valid, credential: "a." + "x".repeat(31) },
  { ...valid, credential: "a." + "x".repeat(129) },
  { ...valid, credential: "A." + "x".repeat(32) },
  { ...valid, credential: "a." + "!".repeat(32) },
  { ...valid, credential: "!a." + "x".repeat(32) },
  { ...valid, headers: { authorization: "override" } },
  { ...valid, customFetchImpl: () => Response.json({}) },
  { ...valid, totalMs: 0 },
  { ...valid, totalMs: 5001 },
  { ...valid, totalMs: 1.5 },
  { ...valid, bodyMs: 0 },
  { ...valid, bodyMs: 2001 },
])("invalid or hidden synthetic configuration fails without disclosing input %#", (input) => {
  expect(() => HomeControl.createScope(client, input)).toThrow("Invalid synthetic configuration");
});
