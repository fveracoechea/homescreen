import { z } from "zod";
import { createTmdbEnv } from "../../tmdb-env.server";

const configuration = z.strictObject({
  origin: z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.origin === value &&
      ["127.0.0.1", "[::1]"].includes(url.hostname) &&
      ["http:", "https:"].includes(url.protocol)
    );
  }),
  accountId: z.string().regex(/^synthetic-[A-Za-z0-9_-]{1,64}$/),
  credentials: z.strictObject({ TMDB_API_ACCESS_TOKEN: z.string(), TMDB_API_KEY: z.string() }),
  ttlMs: z.int().min(1).max(60000).default(1000),
  capacity: z.int().min(1).max(8).default(2),
  totalMs: z.int().min(1).max(2000).default(500),
  bodyMs: z.int().min(1).max(1000).default(200),
  maxBytes: z.int().min(1).max(65536).default(16384),
  ca: z.string().min(1).optional(),
});

export type RecommendationSettings = z.output<typeof configuration>;

export const config = {
  parse(input: unknown) {
    const settings = configuration.parse(input);
    createTmdbEnv(settings.credentials);
    return settings;
  },
};
