import { configuration, plainInput } from "./validation";
import { createFetch, createSchema, type InferOptions } from "@better-fetch/fetch";
import { z } from "zod";
import {
  statusParams,
  statusQuery,
  statusRoutes,
} from "../../../app-server/src/modules/home-status/schemas";
import { createTransport } from "./transport";

type Route = keyof typeof statusRoutes;
type Options = Pick<
  InferOptions<(typeof statusRoutes)[Route], Route>,
  "params" | "query" | "signal"
>;

interface ReadInput {
  route: Route;
  options: Options;
}
const optionsSchema = z.preprocess(
  plainInput,
  z.strictObject({
    params: statusParams,
    query: statusQuery,
    signal: z.instanceof(AbortSignal).optional(),
  }),
);

export const StatusClient = {
  /** Keeps fixture credentials and bounded browser transport local to one status scope. */
  configure(input: unknown) {
    let settings: z.output<typeof configuration>;
    try {
      settings = configuration.parse(input);
    } catch {
      throw new Error("Invalid synthetic configuration");
    }
    const client = createFetch({
      baseURL: settings.origin,
      schema: createSchema(statusRoutes, { strict: true }),
      throw: true,
      retry: 0,
      headers: { authorization: `Bearer ${settings.credential}` },
      customFetchImpl: createTransport(settings),
    });
    return async function read(input: ReadInput) {
      const { route, options } = input;
      try {
        if (route !== "@get/status/:key") throw new Error();
        const parsedOptions = optionsSchema.parse(options);
        return await client("@get/status/:key", {
          params: parsedOptions.params,
          query: parsedOptions.query,
          ...(parsedOptions.signal ? { signal: parsedOptions.signal } : {}),
        });
      } catch (error) {
        if (error instanceof Error && error.message === "Status access rejected") throw error;
        throw new Error("Status request failed");
      }
    };
  },
};
