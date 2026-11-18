import { z } from "zod";

const configuration = z.strictObject({
  origin: z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.origin === value &&
      ["127.0.0.1", "[::1]"].includes(url.hostname) &&
      ["http:", "https:"].includes(url.protocol)
    );
  }),
  token: z
    .string()
    .min(32)
    .max(128)
    .regex(/^synthetic-[A-Za-z0-9_-]+$/),
  entity: z.literal("input_button.synthetic_primary"),
  totalMs: z.int().min(1).max(2000).default(500),
  bodyMs: z.int().min(1).max(1000).default(200),
  ca: z.string().min(1).optional(),
});

export type ActionSettings = z.output<typeof configuration>;

export const config = {
  parse(input: unknown) {
    const result = configuration.safeParse(input);
    if (!result.success) throw new Error("Invalid synthetic action configuration");
    return result.data;
  },
};
