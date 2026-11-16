import {
  BetterFetchError,
  ValidationError,
  createFetch,
  createSchema,
  type InferOptions,
} from "@better-fetch/fetch";
import { z } from "zod";
import { MediaSchemas } from "./schemas";

const route = "@get/3/movie/:movie_id";
const operation = MediaSchemas.movieDetails[route];
const schema = createSchema(MediaSchemas.movieDetails, { strict: true });
type Options = Pick<InferOptions<typeof operation, typeof route>, "params" | "query" | "signal">;
export type MovieDetails = z.output<typeof operation.output>;
export type MovieId = z.input<typeof operation.params>["movie_id"];
export interface MediaConfiguration {
  fetch: (url: string | URL | Request, init?: RequestInit) => Promise<Response>;
}
const optionsSchema = z.strictObject({
  params: operation.params,
  query: operation.query,
  signal: z.instanceof(AbortSignal).optional(),
});
const configuration = z.strictObject({
  fetch: z.custom<MediaConfiguration["fetch"]>((value) => typeof value === "function"),
});

function normalizeFailure(error: unknown, signal?: AbortSignal) {
  if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError"))
    return Object.assign(new Error("Movie request cancelled"), {
      name: "AbortError",
      kind: "cancelled",
    });
  // Better Fetch's error payload is untrusted; only its transport-owned status survives.
  if (error instanceof BetterFetchError)
    return Object.assign(new Error(`Movie request failed (HTTP ${error.status})`), {
      name: "MediaRequestError",
      kind: "http",
      status: error.status,
    });
  if (error instanceof ValidationError || error instanceof SyntaxError)
    return Object.assign(new Error("Invalid movie response"), {
      name: "MediaRequestError",
      kind: "invalid_response",
    });
  return Object.assign(new Error("Movie request could not be completed"), {
    name: "MediaRequestError",
    kind: "network",
  });
}

function create(input: MediaConfiguration) {
  const { fetch: fetchImpl } = configuration.parse(input);
  const client = createFetch({
    baseURL: "https://api.themoviedb.org",
    schema,
    throw: true,
    retry: 0,
    jsonParser: (text): unknown => JSON.parse(text),
    customFetchImpl: fetchImpl,
  });
  return {
    async movieDetails(input: Options) {
      const { params, query, signal } = optionsSchema.parse(input);
      try {
        signal?.throwIfAborted();
        return await client(route, { params, query, ...(signal ? { signal } : {}) });
      } catch (error) {
        throw normalizeFailure(error, signal);
      }
    },
  };
}

export const MediaApi = { create };
