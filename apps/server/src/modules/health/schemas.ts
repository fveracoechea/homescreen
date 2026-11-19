import { z } from "zod";

export const healthOutput = z.strictObject({
  availability: z.literal("available"),
  version: z.literal(1),
});

export const healthRoutes = {
  "@get/health": { query: z.strictObject({}), output: healthOutput },
};
