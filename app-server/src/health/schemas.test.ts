import { expect, test } from "bun:test";
import { createFetch, createSchema } from "@better-fetch/fetch";
import { z } from "zod";
import { healthOutput } from "./schemas";

test("the health wire contract infers known-route output and rejects extra or invalid response fields", async () => {
  let response: unknown = { availability: "available", version: 1 };
  const client = createFetch({
    baseURL: "https://synthetic.invalid",
    schema: createSchema(
      { "@get/health": { query: z.strictObject({}), output: healthOutput } },
      { strict: true },
    ),
    throw: true,
    retry: 0,
    customFetchImpl: async () => Response.json(response),
  });
  const result = await client("@get/health", { query: {} });
  const version: 1 = result.version;
  expect(version).toBe(1);
  expect(result).toEqual({ availability: "available", version: 1 });
  for (response of [
    { availability: "available", version: 2 },
    { availability: "available", version: 1, secret: "canary" },
    { availability: "unavailable", version: 1 },
  ])
    expect(
      await client("@get/health", { query: {} }).then(
        () => "accepted",
        () => "rejected",
      ),
    ).toBe("rejected");
  if (process.argv.includes("--type-probe")) {
    // @ts-expect-error Unknown health routes cannot enter the inferred client.
    await client("@get/config", { query: {} });
    // @ts-expect-error The health version is a literal protocol version, not a string.
    const invalid: string = result.version;
    console.log(invalid);
  }
});
