import { expect, test } from "bun:test";

test("status reads name only the configured primary key and no query", async () => {
  expect(await import("./schemas").catch((error: unknown) => error)).toHaveProperty("statusOutput");
  const { statusRoutes } = await import("./schemas");
  expect(statusRoutes["@get/status/:key"]?.params).toBeDefined();
  expect(statusRoutes["@get/status/:key"]?.query).toBeDefined();
  const { params: statusParams, query: statusQuery } = statusRoutes["@get/status/:key"];
  expect(statusParams.safeParse({ key: "primary" })).toEqual({
    success: true,
    data: { key: "primary" },
  });
  expect(statusQuery.safeParse({})).toEqual({ success: true, data: {} });
  expect(statusParams.safeParse({ key: "light.private" }).success).toBe(false);
  expect(statusParams.safeParse({ key: "primary", url: "http://private" }).success).toBe(false);
  expect(statusQuery.safeParse({ entity: "private" }).success).toBe(false);
});

test("unavailable status never carries an observed state", async () => {
  const { statusRoutes } = await import("./schemas");
  expect(statusRoutes["@get/status/:key"]?.output).toBeDefined();
  const { output: statusOutput } = statusRoutes["@get/status/:key"];
  expect(() => statusOutput.safeParse({ availability: "available", state: "on" })).not.toThrow();
  expect(statusOutput.safeParse({ availability: "available", state: "on" })).toEqual({
    success: true,
    data: { availability: "available", state: "on" },
  });
  expect(statusOutput.safeParse({ availability: "unavailable" })).toEqual({
    success: true,
    data: { availability: "unavailable" },
  });
  expect(statusOutput.safeParse({ availability: "unavailable", state: "on" }).success).toBe(false);
  expect(statusOutput.safeParse({ availability: "available", state: "" }).success).toBe(false);
  expect(
    statusOutput.safeParse({ availability: "available", state: "x".repeat(257) }).success,
  ).toBe(false);
});
