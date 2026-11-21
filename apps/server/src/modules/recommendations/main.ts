import type { z } from "zod";
import { Tmdb, type TmdbSettings } from "../tmdb/main";
import { config, type RecommendationSettings } from "./config";
import { recommendationOutput, recommendationRequest } from "./schemas";

export interface RecommendationInput {
  request: Request;
  isCurrent: () => boolean;
}

interface CacheWriteInput {
  key: string;
  value: z.output<typeof recommendationOutput>;
}

interface Generation {
  readonly controller: AbortController;
  readonly cache: Map<string, { expires: number; value: z.output<typeof recommendationOutput> }>;
}

export interface RecommendationState {
  readonly source: { settings: RecommendationSettings; tmdb: TmdbSettings } | undefined;
  generation: Generation;
}

function remember(
  settings: RecommendationSettings,
  cache: Generation["cache"],
  input: CacheWriteInput,
) {
  const { key, value } = input;
  cache.delete(key);
  if (cache.size >= settings.capacity) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, {
    expires: Date.now() + settings.ttlMs,
    value: recommendationOutput.parse(value),
  });
}

function includesSecret(settings: RecommendationSettings, request: Request, serialized: string) {
  const clientSecret = request.headers.get("authorization")?.split(".").at(-1);
  const secrets = [
    settings.credentials.TMDB_API_ACCESS_TOKEN,
    settings.credentials.TMDB_API_KEY,
    settings.accountId,
    settings.origin,
    clientSecret,
  ];
  return secrets.some(
    (secret) => secret && serialized.includes(JSON.stringify(secret).slice(1, -1)),
  );
}

export const Recommendations = {
  prepare(settings: RecommendationSettings | undefined): RecommendationState {
    return {
      source:
        settings === undefined
          ? undefined
          : {
              settings,
              tmdb: Object.freeze({
                origin: settings.origin,
                token: settings.credentials.TMDB_API_ACCESS_TOKEN,
                recommendations: Object.freeze({
                  totalMs: settings.totalMs,
                  bodyMs: settings.bodyMs,
                  maxBytes: settings.maxBytes,
                  ...(settings.ca ? { ca: settings.ca } : {}),
                }),
              }),
            },
      generation: { controller: new AbortController(), cache: new Map() },
    };
  },
  async read(
    state: RecommendationState,
    input: RecommendationInput,
  ): Promise<z.output<typeof recommendationOutput>> {
    if (state.source === undefined) return { availability: "unavailable" };
    const { settings, tmdb } = state.source;
    const { controller, cache } = state.generation;
    const { request, isCurrent } = input;
    try {
      if (request.signal.aborted || controller.signal.aborted || !isCurrent()) throw new Error();
      recommendationRequest.parse(Object.fromEntries(new URL(request.url).searchParams));
      const key = new Bun.CryptoHasher("sha256")
        .update(request.headers.get("authorization") ?? "")
        .digest("hex");
      const cached = cache.get(key);
      if (cached && cached.expires > Date.now() && isCurrent())
        return recommendationOutput.parse(cached.value);
      const data = await Tmdb.request(
        tmdb,
        "@get/4/account/:account_object_id/movie/recommendations",
        {
          params: { account_object_id: settings.accountId },
          query: { page: 1, language: "en-US" },
          signal: AbortSignal.any([request.signal, controller.signal]),
        },
      );
      if (!isCurrent() || request.signal.aborted || controller.signal.aborted) throw new Error();
      const value = recommendationOutput.parse({ availability: "available", data });
      if (includesSecret(settings, request, JSON.stringify(value))) throw new Error();
      remember(settings, cache, { key, value });
      return value;
    } catch {
      return { availability: "unavailable" };
    }
  },
  retire(state: RecommendationState) {
    state.generation.controller.abort();
    state.generation.cache.clear();
    state.generation = { controller: new AbortController(), cache: new Map() };
  },
  parseConfig(input: unknown) {
    return config.parse(input);
  },
};
