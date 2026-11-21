import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export class EnvironmentValidationError extends Error {
  readonly _tag = "EnvironmentValidationError";
  override readonly name = "EnvironmentValidationError";
}

export const Env = createEnv({
  server: {
    TMDB_API_ACCESS_TOKEN: z.string().min(1),
  },
  emptyStringAsUndefined: true,
  runtimeEnv: Bun.env,
  isServer: true,
  onValidationError(issues) {
    throw new EnvironmentValidationError(
      `Invalid app-server environment: ${issues
        .map((issue) => issue.path?.[0])
        .filter((name) => typeof name === "string")
        .join(", ")}`,
    );
  },
});
