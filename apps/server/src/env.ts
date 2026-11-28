import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export class EnvironmentValidationError extends Error {
  readonly _tag = "EnvironmentValidationError";
  override readonly name = "EnvironmentValidationError";
}

export const Env = createEnv({
  server: {
    TMDB_API_ACCESS_TOKEN: z.string().min(1),
    ZIP_CODE: z
      .string()
      .trim()
      .regex(/^\d{5}$/)
      .optional()
      .catch(() => {
        console.warn("Invalid ZIP_CODE; weather is disabled");
        return undefined;
      }),
    MEDIA_HOST: z.string().min(1).default("127.0.0.1"),
    MEDIA_PORT: z.coerce.number().int().min(1).max(65535).default(3002),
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
