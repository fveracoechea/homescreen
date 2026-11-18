import { expect, test } from "bun:test";
import { v4AccountMovieRecommendations } from "./schemas";

const route =
  v4AccountMovieRecommendations["@get/4/account/:account_object_id/movie/recommendations"];

test("shared recommendation contracts preserve optional fields without invented response values", () => {
  expect(route.output.parse({})).toEqual({});
  expect(route.output.parse({ results: [{}], added: true })).toEqual({ results: [{}] });
  expect(route.output.safeParse({ results: [{ id: "invalid" }] }).success).toBe(false);
  expect(route.output.safeParse({ results: [{ id: 12, title: null }] }).success).toBe(false);
  expect(route.output.parse({ results: [{ id: 12, title: "Synthetic", extra: true }] })).toEqual({
    results: [{ id: 12, title: "Synthetic" }],
  });
});

test("shared recommendation requests reject caller-selected contract extensions", () => {
  expect(route.params.safeParse({ account_object_id: "synthetic", extra: true }).success).toBe(
    false,
  );
  expect(route.query.safeParse(undefined).success).toBe(true);
  expect(route.query.parse({})).toEqual({ page: 1, language: "en-US" });
  expect(route.query.safeParse({ page: "1" }).success).toBe(false);
  expect(route.query.safeParse({ authorization: "forbidden" }).success).toBe(false);
});
