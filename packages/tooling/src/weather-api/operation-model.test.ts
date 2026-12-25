import { expect, test } from "bun:test";
import { transformDocument } from "./operation-model";

test("preserves Weather integer and null branches without dropping other fields", () => {
  const info = { title: "Weather", version: "1" };
  const document = {
    openapi: "3.1.0",
    info,
    paths: {},
    components: {
      schemas: {
        HourlyCode: { type: ["integer", "null"], description: "Hourly weather code" },
        Offset: { type: "integer", minimum: -43200, maximum: 50400, multipleOf: 60 },
        Temperature: { type: ["number", "null"] },
      },
    },
    "x-document": { retained: true },
  } satisfies Parameters<typeof transformDocument>[0];

  expect(transformDocument(document)).toEqual({
    openapi: "3.1.0",
    info,
    paths: {},
    components: {
      schemas: {
        HourlyCode: {
          anyOf: [
            {
              type: "integer",
              minimum: -9007199254740991,
              maximum: 9007199254740991,
              multipleOf: 1,
            },
            { type: "null" },
          ],
          description: "Hourly weather code",
        },
        Offset: { type: "integer", minimum: -43200, maximum: 50400, multipleOf: 60 },
        Temperature: { type: ["number", "null"] },
      },
    },
    "x-document": { retained: true },
  });
});
