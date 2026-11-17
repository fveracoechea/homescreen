import {
  BetterFetchError,
  ValidationError,
  createFetch,
  createSchema,
  type InferOptions,
  type Schema,
} from "@better-fetch/fetch";
import { z } from "zod";
import { MediaSchemas } from "./schemas";

const recommendationsRoute = "@get/4/account/:account_object_id/movie/recommendations";
const recommendationsOperation = MediaSchemas.accountRecommendations[recommendationsRoute];
const recommendationsSchema = createSchema(MediaSchemas.accountRecommendations, { strict: true });
export type AccountRecommendations = z.output<typeof recommendationsOperation.output>;
export type RecommendationsQuery = NonNullable<z.input<typeof recommendationsOperation.query>>;
const clearRoute = "@get/4/list/:list_id/clear";
const clearOperation = MediaSchemas.listClear[clearRoute];
const clearSchema = createSchema(MediaSchemas.listClear, { strict: true });
export type ClearedList = z.output<typeof clearOperation.output>;
const updateItemsRoute = "@put/4/list/:list_id/items";
const updateItemsOperation = MediaSchemas.listUpdateItems[updateItemsRoute];
const updateItemsSchema = createSchema(MediaSchemas.listUpdateItems, { strict: true });
export type UpdateListItems = z.input<typeof updateItemsOperation.input>;

const accountRoute = "@get/3/account/:account_id";
const accountOperation = MediaSchemas.accountDetails[accountRoute];
const accountSchema = createSchema(MediaSchemas.accountDetails, { strict: true });
export type AccountDetails = z.output<typeof accountOperation.output>;
export type AccountId = z.input<typeof accountOperation.params>["account_id"];
const favoriteRoute = "@post/3/account/:account_id/favorite";
const favoriteOperation = MediaSchemas.accountAddFavorite[favoriteRoute];
const favoriteSchema = createSchema(MediaSchemas.accountAddFavorite, { strict: true });
export type AddFavorite = z.input<typeof favoriteOperation.input>;
const languagesRoute = "@get/3/configuration/languages";
const languagesSchema = createSchema(MediaSchemas.configurationLanguages, { strict: true });
const keywordRoute = "@get/3/keyword/:keyword_id";
const keywordOperation = MediaSchemas.keywordDetails[keywordRoute];
const keywordSchema = createSchema(MediaSchemas.keywordDetails, { strict: true });
type KeywordOptions = Pick<
  InferOptions<typeof keywordOperation, typeof keywordRoute>,
  "params" | "signal"
>;

const route = "@get/3/movie/:movie_id";
const discoverRoute = "@get/3/discover/movie";
const discoverOperation = MediaSchemas.discoverMovie[discoverRoute];
const discoverSchema = createSchema(MediaSchemas.discoverMovie, { strict: true });
export type MovieDiscovery = z.output<typeof discoverOperation.output>;
export type DiscoveryQuery = z.input<typeof discoverOperation.query>;
const searchRoute = "@get/3/search/movie";
const searchOperation = MediaSchemas.searchMovie[searchRoute];
const searchSchema = createSchema(MediaSchemas.searchMovie, { strict: true });
export type MovieSearch = z.output<typeof searchOperation.output>;
export type SearchQuery = z.input<typeof searchOperation.query>;
const ratingRoute = "@post/3/movie/:movie_id/rating";
const ratingOperation = MediaSchemas.movieAddRating[ratingRoute];
const ratingSchema = createSchema(MediaSchemas.movieAddRating, { strict: true });
export type MovieRating = z.input<typeof ratingOperation.input>;
const operation = MediaSchemas.movieDetails[route];
const schema = createSchema(MediaSchemas.movieDetails, { strict: true });
const tvRoute = "@get/3/tv/:series_id";
const tvOperation = MediaSchemas.tvSeriesDetails[tvRoute];
const tvSchema = createSchema(MediaSchemas.tvSeriesDetails, { strict: true });
const seasonRoute = "@get/3/tv/:series_id/season/:season_number";
const seasonOperation = MediaSchemas.tvSeasonDetails[seasonRoute];
const seasonSchema = createSchema(MediaSchemas.tvSeasonDetails, { strict: true });
const episodeRoute = "@get/3/tv/:series_id/season/:season_number/episode/:episode_number";
const episodeOperation = MediaSchemas.tvEpisodeDetails[episodeRoute];
const episodeSchema = createSchema(MediaSchemas.tvEpisodeDetails, { strict: true });
const tvRatingRoute = "@post/3/tv/:series_id/rating";
const tvRatingOperation = MediaSchemas.tvSeriesAddRating[tvRatingRoute];
const tvRatingSchema = createSchema(MediaSchemas.tvSeriesAddRating, { strict: true });
const episodeRatingRoute =
  "@post/3/tv/:series_id/season/:season_number/episode/:episode_number/rating";
const episodeRatingOperation = MediaSchemas.tvEpisodeAddRating[episodeRatingRoute];
const episodeRatingSchema = createSchema(MediaSchemas.tvEpisodeAddRating, { strict: true });
export type TvDetails = z.output<typeof tvOperation.output>;
export type TvId = z.input<typeof tvOperation.params>["series_id"];
export type TvQuery = z.input<typeof tvOperation.query>;
type TvOptions = Pick<
  InferOptions<typeof tvOperation, typeof tvRoute>,
  "params" | "query" | "signal"
>;
type SeasonOptions = Pick<
  InferOptions<typeof seasonOperation, typeof seasonRoute>,
  "params" | "query" | "signal"
>;
type EpisodeOptions = Pick<
  InferOptions<typeof episodeOperation, typeof episodeRoute>,
  "params" | "query" | "signal"
>;
type TvRatingOptions = Pick<
  InferOptions<typeof tvRatingOperation, typeof tvRatingRoute>,
  "params" | "query" | "body"
>;
type EpisodeRatingOptions = Pick<
  InferOptions<typeof episodeRatingOperation, typeof episodeRatingRoute>,
  "params" | "query" | "body"
>;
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
  accountId: accountOperation.params.shape.account_id.optional(),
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

function normalizeFailure(
  error: unknown,
  signal?: AbortSignal,
  obsolete = false,
  subject = "Movie",
) {
  if (signal?.aborted || obsolete)
    return Object.assign(new Error(`${subject} request cancelled`), {
      name: "AbortError",
      kind: "cancelled",
    });
  // Better Fetch's error payload is untrusted; only its transport-owned status survives.
  if (error instanceof BetterFetchError)
    return Object.assign(new Error(`${subject} request failed (HTTP ${error.status})`), {
      name: "MediaRequestError",
      kind: "http",
      status: error.status,
    });
  if (error instanceof ValidationError || error instanceof SyntaxError)
    return Object.assign(new Error(`Invalid ${subject.toLowerCase()} response`), {
      name: "MediaRequestError",
      kind: "invalid_response",
    });
  return Object.assign(new Error(`${subject} request could not be completed`), {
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
  function tvClient<S extends Schema>(schema: S) {
    return createFetch({
      baseURL: "https://api.themoviedb.org",
      schema,
      throw: true,
      retry: 0,
      jsonParser: (text): unknown => JSON.parse(text),
      customFetchImpl: fetchImpl,
    });
  }
  const seriesClient = tvClient(tvSchema);
  const recommendationsClient = tvClient(recommendationsSchema);
  const clearClient = tvClient(clearSchema);
  const updateItemsClient = tvClient(updateItemsSchema);
  const accountClient = tvClient(accountSchema);
  const favoriteClient = tvClient(favoriteSchema);
  const languagesClient = tvClient(languagesSchema);
  const keywordClient = tvClient(keywordSchema);
  const discoverClient = tvClient(discoverSchema);
  const searchClient = tvClient(searchSchema);
  const ratingClient = tvClient(ratingSchema);
  const seasonClient = tvClient(seasonSchema);
  const episodeClient = tvClient(episodeSchema);
  const seriesRatingClient = tvClient(tvRatingSchema);
  const episodeRatingClient = tvClient(episodeRatingSchema);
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
    normalizeRecommendations(input: RecommendationsQuery) {
      return recommendationsOperation.query.unwrap().parse(input);
    },
    async accountRecommendations(input: {
      scope: string;
      query: RecommendationsQuery;
      signal?: AbortSignal;
    }) {
      const { scope: expectedScope, query, signal } = input;
      if (!session || scope !== expectedScope)
        throw new Error("Mock account session is unavailable");
      try {
        signal?.throwIfAborted();
        const result = await recommendationsClient(recommendationsRoute, {
          params: { account_object_id: session.accountObjectId },
          query,
          headers: { authorization: `Bearer ${session.accessToken}` },
          ...(signal ? { signal } : {}),
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, signal, scope !== expectedScope, "Account");
      }
    },
    async clearList(input: { id: ListId; scope: string }) {
      const { id, scope: expectedScope } = input;
      if (!session || scope !== expectedScope)
        throw new Error("Mock account session is unavailable");
      try {
        const result = await clearClient(clearRoute, {
          params: { list_id: id },
          headers: { authorization: `Bearer ${session.accessToken}` },
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, undefined, scope !== expectedScope, "List");
      }
    },
    async updateListItems(input: { id: ListId; body: UpdateListItems; scope: string }) {
      const { id, body, scope: expectedScope } = input;
      if (!session || scope !== expectedScope)
        throw new Error("Mock account session is unavailable");
      try {
        const result = await updateItemsClient(updateItemsRoute, {
          params: { list_id: id },
          ...(body === undefined ? {} : { body }),
          headers: { authorization: `Bearer ${session.accessToken}` },
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, undefined, scope !== expectedScope, "List");
      }
    },
    async accountDetails(input: { scope: string; signal?: AbortSignal }) {
      const { scope: expectedScope, signal } = input;
      if (!session || session.accountId === undefined || scope !== expectedScope)
        throw new Error("Mock v3 account session is unavailable");
      try {
        signal?.throwIfAborted();
        const result = await accountClient(accountRoute, {
          params: { account_id: session.accountId },
          headers: { authorization: `Bearer ${session.accessToken}` },
          ...(signal ? { signal } : {}),
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, signal, scope !== expectedScope, "Account");
      }
    },
    async addAccountFavorite(input: { body: AddFavorite; scope: string }) {
      const { body, scope: expectedScope } = input;
      if (!session || session.accountId === undefined || scope !== expectedScope)
        throw new Error("Mock v3 account session is unavailable");
      try {
        const result = await favoriteClient(favoriteRoute, {
          params: { account_id: session.accountId },
          ...(body === undefined ? {} : { body }),
          headers: { authorization: `Bearer ${session.accessToken}` },
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, undefined, scope !== expectedScope, "Account");
      }
    },
    async configurationLanguages(input: { signal?: AbortSignal }) {
      const { signal } = input;
      try {
        signal?.throwIfAborted();
        return await languagesClient(languagesRoute, { signal: signal ?? null });
      } catch (error) {
        throw normalizeFailure(error, signal, false, "Metadata");
      }
    },
    async keywordDetails(input: KeywordOptions) {
      const { params, signal } = input;
      try {
        signal?.throwIfAborted();
        return await keywordClient(keywordRoute, { params, ...(signal ? { signal } : {}) });
      } catch (error) {
        throw normalizeFailure(error, signal ?? undefined, false, "Metadata");
      }
    },
    async addMovieRating(input: { id: MovieId; body: MovieRating; scope: string }) {
      const { id, body, scope: expectedScope } = input;
      if (!session || scope !== expectedScope)
        throw new Error("Mock account session is unavailable");
      try {
        const result = await ratingClient(ratingRoute, {
          params: { movie_id: id },
          query: {},
          ...(body === undefined ? {} : { body }),
          headers: { authorization: `Bearer ${session.accessToken}` },
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, undefined, scope !== expectedScope);
      }
    },
    async searchMovies(input: { query: SearchQuery; signal?: AbortSignal }) {
      const { query, signal } = input;
      try {
        signal?.throwIfAborted();
        return await searchClient(searchRoute, { query, ...(signal ? { signal } : {}) });
      } catch (error) {
        throw normalizeFailure(error, signal);
      }
    },
    async discoverMovies(input: { query: DiscoveryQuery; signal?: AbortSignal }) {
      const { query, signal } = input;
      try {
        signal?.throwIfAborted();
        return await discoverClient(discoverRoute, { query, ...(signal ? { signal } : {}) });
      } catch (error) {
        throw normalizeFailure(error, signal);
      }
    },
    normalizeTv(input: TvQuery) {
      return tvOperation.query.parse(input);
    },
    async tvSeriesDetails(input: TvOptions) {
      const { params, query, signal } = input;
      try {
        signal?.throwIfAborted();
        return await seriesClient(tvRoute, { params, query, ...(signal ? { signal } : {}) });
      } catch (error) {
        throw normalizeFailure(error, signal ?? undefined, false, "TV");
      }
    },
    async tvSeasonDetails(input: SeasonOptions) {
      const { params, query, signal } = input;
      try {
        signal?.throwIfAborted();
        return await seasonClient(seasonRoute, { params, query, ...(signal ? { signal } : {}) });
      } catch (error) {
        throw normalizeFailure(error, signal ?? undefined, false, "TV");
      }
    },
    async tvEpisodeDetails(input: EpisodeOptions) {
      const { params, query, signal } = input;
      try {
        signal?.throwIfAborted();
        return await episodeClient(episodeRoute, { params, query, ...(signal ? { signal } : {}) });
      } catch (error) {
        throw normalizeFailure(error, signal ?? undefined, false, "TV");
      }
    },
    async tvSeriesAddRating(input: TvRatingOptions) {
      const { params, query, body } = input;
      const expectedScope = scope;
      if (!session) throw new Error("Mock account session is unavailable");
      try {
        const result = await seriesRatingClient(tvRatingRoute, {
          params,
          query,
          ...(body === undefined ? {} : { body }),
          headers: { authorization: `Bearer ${session.accessToken}` },
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, undefined, scope !== expectedScope, "TV");
      }
    },
    async tvEpisodeAddRating(input: EpisodeRatingOptions) {
      const { params, query, body } = input;
      const expectedScope = scope;
      if (!session) throw new Error("Mock account session is unavailable");
      try {
        const result = await episodeRatingClient(episodeRatingRoute, {
          params,
          query,
          ...(body === undefined ? {} : { body }),
          headers: { authorization: `Bearer ${session.accessToken}` },
        });
        if (scope !== expectedScope) throw new DOMException("Session replaced", "AbortError");
        return result;
      } catch (error) {
        throw normalizeFailure(error, undefined, scope !== expectedScope, "TV");
      }
    },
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
