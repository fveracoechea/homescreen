import { createFetch, createSchema } from "@better-fetch/fetch";
import type { InferOptions } from "@better-fetch/fetch";
import { z } from "zod";
import { Http } from "../http/main";
import type { TransportConfig } from "../http/main";
import { statusRoutes } from "@homescreen/contracts/home-status/schemas";

type StatusRoute = keyof typeof statusRoutes;
type StatusOptions = Pick<
  InferOptions<(typeof statusRoutes)[StatusRoute], StatusRoute>,
  "params" | "query" | "signal"
>;

interface StatusReadInput {
  route: StatusRoute;
  options: StatusOptions;
}

export interface StatusClientInput extends TransportConfig {
  token: string;
}

const optionKeys = z.strictObject({
  params: z.unknown(),
  query: z.unknown(),
  signal: z.unknown().optional(),
});

export const HomeStatusClient = {
  create(input: StatusClientInput) {
    const { token, ...config } = input;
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
      schema: createSchema(statusRoutes, { strict: true }),
      throw: true,
      retry: 0,
      customFetchImpl: Http.createTransport(config),
      headers: { authorization: `Bearer ${token}` },
    });
    return async function read(input: StatusReadInput) {
      const { route, options } = input;
      try {
        if (route !== "@get/status/:key") throw new Error();
        optionKeys.parse(options);
        return await client("@get/status/:key", {
          params: options.params,
          query: options.query,
          signal: options.signal,
        });
      } catch {
        throw new Error("HTTP request failed");
      }
    };
  },
};
