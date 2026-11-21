import { createFetch, createSchema } from "@better-fetch/fetch";
import { mediaRoutes } from "@homescreen/contracts/tmdb/schemas";
import { Env } from "../../env";

export const Tmdb = {
  fetch: createFetch({
    baseURL: "https://api.themoviedb.org",
    auth: { type: "Bearer", token: Env.TMDB_API_ACCESS_TOKEN },
    schema: createSchema(mediaRoutes, { strict: true }),
    throw: true,
    retry: 0,
    timeout: 5000,
  }),
};
