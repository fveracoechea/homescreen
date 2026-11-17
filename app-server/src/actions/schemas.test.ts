import { expect, test } from "bun:test";
import { actionOutput, actionRequest, pressInput, pressRoutes } from "./schemas";

test("strict ingress, server-owned parameters and accepted receipt reject permission expansion and physical success claims", () => {
  const ingress = {
    method: "POST",
    path: "/actions/synthetic-press",
    query: {},
    body: null,
  } as const;
  expect(actionRequest.parse(ingress)).toEqual(ingress);
  for (const override of [
    { method: "GET" },
    { query: { entity: "other" } },
    { body: {} },
    { service: "other" },
  ])
    expect(actionRequest.safeParse({ ...ingress, ...override }).success).toBe(false);
  expect(pressInput.parse({ entity_id: "input_button.synthetic_primary" })).toEqual({
    entity_id: "input_button.synthetic_primary",
  });
  expect(
    pressInput.safeParse({ entity_id: "input_button.synthetic_primary", parameters: {} }).success,
  ).toBe(false);
  expect(pressInput.safeParse({ entity_id: "input_button.other" }).success).toBe(false);
  expect(pressRoutes["@post/api/services/input_button/press"].output.parse([])).toEqual([]);
  expect(pressRoutes["@post/api/services/input_button/press"].output.safeParse([{}]).success).toBe(
    false,
  );
  for (const outcome of ["accepted", "unknown", "not_submitted"] as const)
    expect(actionOutput.parse({ outcome })).toEqual({ outcome });
  for (const invalid of [
    { outcome: "success" },
    { outcome: "accepted", state: "on" },
    { outcome: "unknown", error: "secret" },
  ])
    expect(actionOutput.safeParse(invalid).success).toBe(false);
});
