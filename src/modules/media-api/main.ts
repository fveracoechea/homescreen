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
const favoritesRoute = "@get/4/account/:account_object_id/movie/favorites";
const favoritesOperation = MediaSchemas.accountFavoriteMovies[favoritesRoute];
const favoritesSchema = createSchema(MediaSchemas.accountFavoriteMovies, { strict: true });
export type FavoriteMovies = z.output<typeof favoritesOperation.output>;
export type FavoritesQuery = z.input<typeof favoritesOperation.query>;
const syntheticSession = z.strictObject({
  scope: z.string().min(1),
  accountObjectId: z.string().min(1),
  accessToken: z.string().startsWith("synthetic-"),
});
export type SyntheticSession = z.input<typeof syntheticSession>;
type Options = Pick<InferOptions<typeof operation, typeof route>, "params" | "query" | "signal">;
export type MovieDetails = z.output<typeof operation.output>;
export type MovieId = z.input<typeof operation.params>["movie_id"];
export interface MediaConfiguration {
  fetch: (url: string | URL | Request, init?: RequestInit) => Promise<Response>;
  syntheticSession?: SyntheticSession;
}
const optionsSchema = z.strictObject({
  params: operation.params,
  query: operation.query,
  signal: z.instanceof(AbortSignal).optional(),
});
const configuration = z.strictObject({
  fetch: z.custom<MediaConfiguration["fetch"]>((value) => typeof value === "function"),
  syntheticSession: syntheticSession.optional(),
});

function normalizeFailure(error: unknown, signal?: AbortSignal, obsolete = false) {
  if (signal?.aborted || obsolete)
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
  const { fetch: fetchImpl, syntheticSession: initialSession } = configuration.parse(input);
  let session = initialSession;
  const identity = crypto.randomUUID();
  let revision = 0;
  let scope = `${identity}:${revision}:${session?.scope ?? "signed-out"}`;
  const listeners = new Set<() => void>();
  const favoritesClient = createFetch({
    baseURL: "https://api.themoviedb.org",
    schema: favoritesSchema,
    throw: true,
    retry: 0,
    jsonParser: (text): unknown => JSON.parse(text),
    customFetchImpl: fetchImpl,
  });
  const client = createFetch({
    baseURL: "https://api.themoviedb.org",
    schema,
    throw: true,
    retry: 0,
    jsonParser: (text): unknown => JSON.parse(text),
    customFetchImpl: fetchImpl,
  });
  return {
    session: {
      getSnapshot: () => scope,
      isSignedIn: () => session !== undefined,
      subscribe(this: void, listener: () => void) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      replace(input: SyntheticSession | null) {
        session = input === null ? undefined : syntheticSession.parse(input);
        scope = `${identity}:${++revision}:${session?.scope ?? "signed-out"}`;
        for (const listener of listeners) listener();
      },
    },
    normalizeFavorites(input: FavoritesQuery) {
      return favoritesOperation.query.parse(input);
    },
    async accountFavoriteMovies(input: {
      query: FavoritesQuery;
      scope: string;
      signal?: AbortSignal;
    }) {
      const { query, scope: expectedScope, signal } = input;
      if (!session || scope !== expectedScope)
        throw new Error("Mock account session is unavailable");
      const current = session;
      try {
        signal?.throwIfAborted();
        const result = await favoritesClient(favoritesRoute, {
          params: { account_object_id: current.accountObjectId },
          query,
          headers: { authorization: `Bearer ${current.accessToken}` },
          ...(signal ? { signal } : {}),
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, signal, scope !== expectedScope);
      }
    },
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
