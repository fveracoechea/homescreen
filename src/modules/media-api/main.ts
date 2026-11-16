import { createFetch, createSchema, type InferOptions } from "@better-fetch/fetch";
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

function create(input: MediaConfiguration) {
  const { fetch: fetchImpl } = configuration.parse(input);
  const client = createFetch({
    baseURL: "https://api.themoviedb.org",
    schema,
    throw: true,
    retry: 0,
    customFetchImpl: fetchImpl,
  });
  return {
    async movieDetails(input: Options) {
      const { params, query, signal } = optionsSchema.parse(input);
      return client(route, { params, query, ...(signal ? { signal } : {}) });
    },
  };
}

export const MediaApi = { create };
