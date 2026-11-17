import { expect, test } from "bun:test";
import { Actions } from "./main";

const valid = {
  origin: "http://127.0.0.1:1",
  token: "synthetic-action-upstream-secret",
  entity: "input_button.synthetic_primary" as const,
};
test("configuration authorizes only the fixed synthetic loopback operation and bounded transport", () => {
  expect(Actions.parseConfig(valid)).toEqual({ ...valid, totalMs: 500, bodyMs: 200 });
  expect(
    Actions.parseConfig({ ...valid, origin: "https://[::1]:1234", ca: "synthetic-ca" }).ca,
  ).toBe("synthetic-ca");
  for (const override of [
    { origin: "https://example.invalid" },
    { origin: "http://localhost:1" },
    { origin: "http://127.0.0.1:1/path" },
    { origin: "http://user:secret@127.0.0.1:1" },
    { origin: "ftp://127.0.0.1" },
    { origin: "http://127.0.0.1:1?query" },
    { entity: "input_button.household" },
    { service: "light.turn_on" },
    { parameters: {} },
    { command: "forbidden" },
    { url: "http://127.0.0.1" },
    { token: "real-token-canary" },
    { token: "synthetic-short" },
    { token: "synthetic-" + "x".repeat(129) },
    { totalMs: 0 },
    { totalMs: 2001 },
    { bodyMs: 0 },
    { bodyMs: 1001 },
    { ca: "" },
  ])
    expect(() => Actions.parseConfig({ ...valid, ...override })).toThrow(
      "Invalid synthetic action configuration",
    );
});
