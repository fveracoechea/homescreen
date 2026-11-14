import { createFetch, createSchema } from "@better-fetch/fetch";
import type { InferOptions } from "@better-fetch/fetch";
import { z } from "zod";
import { statusOutput, statusParams, statusQuery } from "../home-status/schemas";
import { transport } from "./transport";
import type { TransportConfig } from "./transport";

const statusSchema = createSchema(
  {
    "@get/status/:key": { params: statusParams, query: statusQuery, output: statusOutput },
  },
  // Stryker disable next-line ObjectLiteral: Better Fetch strictness affects types; the explicit route guard owns runtime rejection.
  {
    // Stryker disable next-line BooleanLiteral: Better Fetch strictness affects types; the explicit route guard owns runtime rejection.
    strict: true,
  },
);

type StatusRoute = keyof typeof statusSchema.schema;
type StatusOptions = Pick<
  InferOptions<(typeof statusSchema.schema)[StatusRoute], StatusRoute>,
  "params" | "query" | "signal"
>;

const optionKeys = z.strictObject({
  params: z.unknown(),
  query: z.unknown(),
  signal: z.unknown().optional(),
});

function createStatusClient({ token, ...config }: TransportConfig & { token: string }) {
  if (
    !z
      .string()
      .min(1)
      .max(4096)
      .regex(/^[A-Za-z0-9._~+/-]+=*$/)
      .safeParse(token).success
  )
    throw new Error("Invalid HTTP configuration");
  const client = createFetch({
    baseURL: config.origin,
    schema: statusSchema,
    throw: true,
    retry: 0,
    customFetchImpl: transport.create(config),
    headers: { authorization: `Bearer ${token}` },
  });
  return async function read(route: StatusRoute, options: StatusOptions) {
    try {
      if (route !== "@get/status/:key") throw new Error();
      optionKeys.parse(options);
      return await client(route, options);
    } catch {
      throw new Error("HTTP request failed");
    }
  };
}

export const Http = { createStatusClient, createTransport: transport.create };
