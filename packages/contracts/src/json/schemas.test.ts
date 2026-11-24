import { expect, test } from "bun:test";
import { JsonString } from "./schemas";

test("JSON text preserves native decoding, including overflow and prototype-named members", () => {
  expect(
    JsonString.parse('{"values":[null,true,"text",-0,1e400],"__proto__":{"ok":true}}'),
  ).toEqual({
    values: [null, true, "text", -0, Infinity],
    ["__proto__"]: { ok: true },
  });
  expect(JsonString.parse("1e400")).toBe(Infinity);
  expect(Object.is(JsonString.parse("-0"), -0)).toBe(true);
  expect(JsonString.parse("null")).toBe(null);
  expect(JsonString.safeParse("{invalid").success).toBe(false);
  expect(JsonString.safeParse(1).success).toBe(false);
});
