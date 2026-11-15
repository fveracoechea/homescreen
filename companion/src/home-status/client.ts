import { createFetch, createSchema } from "@better-fetch/fetch";
import type { InferOptions } from "@better-fetch/fetch";
import { z } from "zod";
import { Http } from "../http/main";
import type { TransportConfig } from "../http/main";
import { statusOutput, statusParams, statusQuery } from "./schemas";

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

function create({ token, ...config }: TransportConfig & { token: string }) {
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
    customFetchImpl: Http.createTransport(config),
    headers: { authorization: `Bearer ${token}` },
  });
  return async function read(route: StatusRoute, options: StatusOptions) {
    try {
      if (route !== "@get/status/:key") throw new Error();
      optionKeys.parse(options);
      return await client(route, {
        params: options.params,
        query: options.query,
        signal: options.signal,
      });
    } catch {
      throw new Error("HTTP request failed");
    }
  };
}

export const HomeStatusClient = { create };
