import { expect, test } from "bun:test";
import { transformEffectDocument } from "./operation-model";

const metadata = { openapi: "3.1.0", info: { title: "TMDB", version: "1" } };

test("rejects malformed TMDB path items and operations", () => {
  const invalidPath = { ...metadata, paths: { "/discover/movie": {} } };
  const invalidOperation = { ...metadata, paths: { "/discover/movie": { get: {} } } };
  Object.assign(invalidPath.paths, { "/discover/movie": null });
  Object.assign(invalidOperation.paths["/discover/movie"], { get: [] });

  expect(() => transformEffectDocument(invalidPath)).toThrow();
  expect(() => transformEffectDocument(invalidOperation)).toThrow();
});

test("corrects TMDB discovery without dropping unrelated OpenAPI fields", () => {
  const operation = {
    operationId: "discover-movie",
    parameters: [
      { in: "query" as const, name: "with_release_type", schema: { type: "integer" as const } },
      { in: "header" as const, name: "X-Example", schema: { type: "string" as const } },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/json": {
            schema: {
              properties: {
                vote_average: { type: "integer" as const, example: 7.5 },
                poster_path: { type: "string" as const },
                page: { type: "integer" as const, minimum: 1 },
              },
            },
          },
        },
      },
    },
    "x-operation": { retained: true },
  };
  const spec = {
    ...metadata,
    paths: { "/discover/movie": { get: operation, "x-path": { retained: true } } },
    "x-document": { retained: true },
  };

  expect(transformEffectDocument(spec)).toEqual({
    ...metadata,
    paths: {
      "/discover/movie": {
        get: {
          operationId: "discover-movie",
          parameters: [
            { in: "query", name: "with_release_type", schema: { type: "string" } },
            { in: "header", name: "x-example", schema: { type: "string" } },
          ],
          responses: {
            "200": {
              description: "OK",
              content: {
                "application/json": {
                  schema: {
                    properties: {
                      vote_average: { type: "number" },
                      poster_path: { anyOf: [{ type: "string" }, { type: "null" }] },
                      page: {
                        type: "integer",
                        minimum: 1,
                        maximum: 9007199254740991,
                        multipleOf: 1,
                      },
                    },
                  },
                },
              },
            },
          },
          "x-operation": { retained: true },
        },
        "x-path": { retained: true },
      },
    },
    "x-document": { retained: true },
  });
});
