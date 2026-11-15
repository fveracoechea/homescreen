import { configuration, plainInput } from "./validation";
import { createFetch, createSchema, type InferOptions } from "@better-fetch/fetch";
import { z } from "zod";
import {
  statusOutput,
  statusParams,
  statusQuery,
} from "../../../companion/src/home-status/schemas";
import { createTransport } from "./transport";

const schema = createSchema(
  {
    "@get/status/:key": { params: statusParams, query: statusQuery, output: statusOutput },
  },
  // Stryker disable next-line ObjectLiteral: Strictness constrains inferred route types; the explicit guard owns runtime route rejection.
  {
    // Stryker disable next-line BooleanLiteral: Strict route inference is compiler-verified; the guard owns runtime route rejection.
    strict: true,
  },
);
type Route = keyof typeof schema.schema;
type Options = Pick<
  InferOptions<(typeof schema.schema)[Route], Route>,
  "params" | "query" | "signal"
>;
const optionsSchema = z.preprocess(
  plainInput,
  z.strictObject({
    params: statusParams,
    query: statusQuery,
    signal: z.instanceof(AbortSignal).optional(),
  }),
);

export function createClient(input: unknown) {
  let settings: z.output<typeof configuration>;
  try {
    settings = configuration.parse(input);
  } catch {
    throw new Error("Invalid synthetic configuration");
  }
  const client = createFetch({
    baseURL: settings.origin,
    schema,
    throw: true,
    retry: 0,
    headers: { authorization: `Bearer ${settings.credential}` },
    customFetchImpl: createTransport(settings),
  });
  return async function read(route: Route, options: Options) {
    try {
      if (route !== "@get/status/:key") throw new Error();
      const parsedOptions = optionsSchema.parse(options);
      return await client(route, {
        params: parsedOptions.params,
        query: parsedOptions.query,
        ...(parsedOptions.signal ? { signal: parsedOptions.signal } : {}),
      });
    } catch (error) {
      if (error instanceof Error && error.message === "Status access rejected") throw error;
      throw new Error("Status request failed");
    }
  };
}
