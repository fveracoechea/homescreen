import { z } from "zod";

const credential = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{1,32}$/),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
const credentials = z
  .array(credential)
  .min(1)
  .max(16)
  .refine((items) => new Set(items.map((item) => item.id)).size === items.length);
const origin = z.url().pipe(
  z.string().refine((value) => {
    const url = new URL(value);
    return (
      value === url.origin &&
      (url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "127.0.0.1"))
    );
  }),
);
const configuration = z.strictObject({
  hostname: z.literal("127.0.0.1"),
  port: z.int().min(0).max(65535),
  ingressMs: z.int().min(25).max(1000).default(250),
  socketMs: z.int().min(100).max(6000).default(6000),
  tls: z.strictObject({ key: z.string().min(1), cert: z.string().min(1) }),
  credentials,
  origins: z.array(z.union([origin, z.literal("null")])).max(16),
  entities: z.strictObject({ primary: z.string().regex(/^sensor\.synthetic_[a-z0-9_]{1,64}$/) }),
  upstream: z.strictObject({
    origin,
    token: z
      .string()
      .min(32)
      .max(256)
      .regex(/^[A-Za-z0-9_-]+$/),
    ca: z.string().min(1).optional(),
    totalMs: z.int().min(1).max(5000).default(1000),
    bodyMs: z.int().min(1).max(2000).default(500),
  }),
});

export type CompanionConfig = z.output<typeof configuration>;

function parse(input: unknown): CompanionConfig {
  const result = configuration.safeParse(input);
  if (!result.success) throw new Error("Invalid companion configuration");
  return result.data;
}

function parseCredentials(input: unknown) {
  const result = credentials.safeParse(input);
  if (!result.success) throw new Error("Invalid companion configuration");
  return result.data;
}

function environment() {
  try {
    const raw = Bun.env.COMPANION_CONFIG;
    if (!raw || raw.length > 65536) throw new Error();
    const input: unknown = JSON.parse(raw);
    return parse(input);
  } catch {
    throw new Error("Invalid companion configuration");
  }
}

export const Config = { parse, parseCredentials, environment };
