import { z } from "zod";

export const healthOutput = z.strictObject({
  availability: z.literal("available"),
  version: z.literal(1),
});
