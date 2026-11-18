import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

class ValidationError extends Error {}

interface Environment {
  TMDB_API_ACCESS_TOKEN?: string | undefined;
  TMDB_API_KEY?: string | undefined;
}

export const ServerEnv = {
  ValidationError,
  parse(
    environment: Environment = {
      TMDB_API_ACCESS_TOKEN: process.env.TMDB_API_ACCESS_TOKEN,
      TMDB_API_KEY: process.env.TMDB_API_KEY,
    },
  ) {
    return createEnv({
      server: {
        TMDB_API_ACCESS_TOKEN: z.string().min(1),
        TMDB_API_KEY: z.string().min(1),
      },
      runtimeEnvStrict: {
        TMDB_API_ACCESS_TOKEN: environment.TMDB_API_ACCESS_TOKEN,
        TMDB_API_KEY: environment.TMDB_API_KEY,
      },
      emptyStringAsUndefined: true,
      onValidationError(issues) {
        const names = ["TMDB_API_ACCESS_TOKEN", "TMDB_API_KEY"].filter((name) =>
          issues.some((issue) => issue.path?.[0] === name),
        );
        throw new ValidationError(`Invalid app-server environment: ${names.join(", ")}`);
      },
    });
  },
};
