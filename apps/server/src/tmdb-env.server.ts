import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export class ValidationError extends Error {}

const server = z.strictObject({
  TMDB_API_ACCESS_TOKEN: z.string().min(1),
  TMDB_API_KEY: z.string().min(1),
});
type Environment = {
  [Key in keyof z.input<typeof server>]?: z.input<typeof server>[Key] | undefined;
};

export function createTmdbEnv(
  environment: Environment = {
    TMDB_API_ACCESS_TOKEN: process.env.TMDB_API_ACCESS_TOKEN,
    TMDB_API_KEY: process.env.TMDB_API_KEY,
  },
) {
  return createEnv({
    server: server.shape,
    runtimeEnvStrict: {
      TMDB_API_ACCESS_TOKEN: environment.TMDB_API_ACCESS_TOKEN,
      TMDB_API_KEY: environment.TMDB_API_KEY,
    },
    emptyStringAsUndefined: true,
    onValidationError(issues) {
      const names = Object.keys(server.shape).filter((name) =>
        issues.some((issue) => issue.path?.[0] === name),
      );
      throw new ValidationError(`Invalid app-server environment: ${names.join(", ")}`);
    },
  });
}
