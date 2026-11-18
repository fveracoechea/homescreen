import { createFetch, createSchema } from "@better-fetch/fetch";
import type { z } from "zod";
import { Http } from "../http/main";
import { v4AccountMovieRecommendations } from "@homescreen/contracts/media-recommendations/schemas";
import { config } from "./config";
import { recommendationOutput, recommendationRequest } from "./schemas";

interface RecommendationInput {
  request: Request;
  isCurrent: () => boolean;
}

interface CacheWriteInput {
  key: string;
  value: z.output<typeof recommendationOutput>;
}

function scope(input: unknown) {
  const controller = new AbortController();
  if (input === undefined)
    return {
      read: async () => recommendationOutput.parse({ availability: "unavailable" }),
      dispose: () => controller.abort(),
    };
  const settings = config.parse(input);
  const client = createFetch({
    baseURL: settings.origin,
    schema: createSchema(v4AccountMovieRecommendations, { strict: true }),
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
  const cache = new Map<
    string,
    { expires: number; value: z.output<typeof recommendationOutput> }
  >();

  function remember(input: CacheWriteInput) {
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

  async function read(input: RecommendationInput): Promise<z.output<typeof recommendationOutput>> {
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
      const serialized = JSON.stringify(value);
      const clientSecret = request.headers.get("authorization")?.split(".").at(-1);
      const secrets = [
        settings.credentials.TMDB_API_ACCESS_TOKEN,
        settings.credentials.TMDB_API_KEY,
        settings.accountId,
        settings.origin,
        clientSecret,
      ];
      if (
        secrets.some((secret) => secret && serialized.includes(JSON.stringify(secret).slice(1, -1)))
      )
        throw new Error();
      remember({ key, value });
      return value;
    } catch {
      return { availability: "unavailable" };
    }
  }
  return {
    read,
    dispose: () => {
      controller.abort();
      cache.clear();
    },
  };
}

export const Recommendations = {
  /** Cache and cancellation generations belong to this configuration, never the process. */
  create(input: unknown) {
    let settings = input === undefined ? undefined : config.parse(input);
    let active = scope(settings);
    function replace(input: unknown) {
      const parsed = input === undefined ? undefined : config.parse(input);
      const next = scope(parsed);
      active.dispose();
      active = next;
      settings = parsed;
    }
    return {
      read(input: RecommendationInput) {
        return active.read(input);
      },
      replace,
      retire: () => replace(settings),
    };
  },
  parseConfig(input: unknown) {
    return config.parse(input);
  },
};
