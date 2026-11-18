import { z } from "zod";

export const statusParams = z.strictObject({ key: z.literal("primary") });
export const statusQuery = z.strictObject({});
export const statusOutput = z.discriminatedUnion("availability", [
  z.strictObject({ availability: z.literal("available"), state: z.string().min(1).max(256) }),
  z.strictObject({ availability: z.literal("unavailable") }),
]);

export const statusRoutes = {
  "@get/status/:key": { params: statusParams, query: statusQuery, output: statusOutput },
};
