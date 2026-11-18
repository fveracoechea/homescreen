import { expect, test } from "bun:test";
import { recommendationOutput, recommendationRequest } from "./schemas";

test("recommendation wire data preserves optional fields and rejects invented guarantees", () => {
  expect(recommendationOutput.parse({ availability: "available", data: {} })).toEqual({
    availability: "available",
    data: {},
  });
  for (const data of [
    { results: [{ id: "12" }] },
    { results: [{ poster_path: null }] },
    { token: "canary" },
    { results: [{ extra: true }] },
  ])
    expect(recommendationOutput.safeParse({ availability: "available", data }).success).toBe(false);
  expect(recommendationRequest.safeParse({ account: "other" }).success).toBe(false);
  expect(recommendationOutput.safeParse({ availability: "unavailable", data: {} }).success).toBe(
    false,
  );
});
