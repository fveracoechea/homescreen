import { createFetch } from "@better-fetch/fetch";
import { fetchSchema } from "../../lib/fetch-schema";
import type { z } from "zod";
import { Http } from "../http/main";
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
  readonly source:
    | { settings: RecommendationSettings; client: ReturnType<typeof createClient> }
    | undefined;
  generation: Generation;
}

function createClient(settings: RecommendationSettings) {
  return createFetch({
    baseURL: settings.origin,
    schema: fetchSchema,
    throw: true,
    retry: 0,
    headers: { authorization: `Bearer ${settings.credentials.TMDB_API_ACCESS_TOKEN}` },
    customFetchImpl: Http.createTransport({
      origin: settings.origin,
      totalMs: settings.totalMs,
      bodyMs: settings.bodyMs,
      maxSuccessBytes: settings.maxBytes,
      maxErrorBytes: 512,
      ...(settings.ca ? { ca: settings.ca } : {}),
    }),
  });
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
      source: settings === undefined ? undefined : { settings, client: createClient(settings) },
      generation: { controller: new AbortController(), cache: new Map() },
    };
  },
  async read(
    state: RecommendationState,
    input: RecommendationInput,
  ): Promise<z.output<typeof recommendationOutput>> {
    if (state.source === undefined) return { availability: "unavailable" };
    const { settings, client } = state.source;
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
      const data = await client("@get/4/account/:account_object_id/movie/recommendations", {
        params: { account_object_id: settings.accountId },
        query: { page: 1, language: "en-US" },
        signal: AbortSignal.any([request.signal, controller.signal]),
      });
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
