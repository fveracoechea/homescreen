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
const listRoute = "@get/4/list/:list_id";
const listOperation = MediaSchemas.listDetails[listRoute];
const listsSchema = createSchema(MediaSchemas.listDetails, { strict: true });
export type ListDetails = z.output<typeof listOperation.output>;
export type ListId = z.input<typeof listOperation.params>["list_id"];
export type ListQuery = z.input<typeof listOperation.query>;
const addRoute = "@post/4/list/:list_id/items";
const addOperation = MediaSchemas.listAddItems[addRoute];
const addSchema = createSchema(MediaSchemas.listAddItems, { strict: true });
export type AddListItems = z.input<typeof addOperation.input>;
export type AddedListItems = z.output<typeof addOperation.output>;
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
  const addClient = createFetch({
    baseURL: "https://api.themoviedb.org",
    schema: addSchema,
    throw: true,
    retry: 0,
    jsonParser: (text): unknown => JSON.parse(text),
    customFetchImpl: fetchImpl,
  });
  const listsClient = createFetch({
    baseURL: "https://api.themoviedb.org",
    schema: listsSchema,
    throw: true,
    retry: 0,
    jsonParser: (text): unknown => JSON.parse(text),
    customFetchImpl: fetchImpl,
  });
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
    normalizeList(input: ListQuery) {
      return listOperation.query.parse(input);
    },
    async addListItems(input: { id: ListId; body: AddListItems; scope: string }) {
      const { id, body, scope: expectedScope } = input;
      if (!session || scope !== expectedScope)
        throw new Error("Mock account session is unavailable");
      try {
        const result = await addClient(addRoute, {
          params: { list_id: id },
          ...(body === undefined ? {} : { body }),
          headers: { authorization: `Bearer ${session.accessToken}` },
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, undefined, scope !== expectedScope);
      }
    },
    async listDetails(input: {
      id: ListId;
      query: ListQuery;
      scope: string;
      signal?: AbortSignal;
    }) {
      const { id, query, scope: expectedScope, signal } = input;
      if (!session || scope !== expectedScope)
        throw new Error("Mock account session is unavailable");
      try {
        signal?.throwIfAborted();
        const result = await listsClient(listRoute, {
          params: { list_id: id },
          query,
          headers: { authorization: `Bearer ${session.accessToken}` },
          ...(signal ? { signal } : {}),
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, signal, scope !== expectedScope);
      }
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
