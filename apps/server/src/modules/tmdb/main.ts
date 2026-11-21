import { createFetch, createSchema } from "@better-fetch/fetch";
import type { Schema } from "@better-fetch/fetch";
import { mediaRoutes } from "@homescreen/contracts/media-catalog/generated/schemas";
import { v4AccountMovieRecommendations } from "@homescreen/contracts/media-recommendations/schemas";
import { z } from "zod";
import { Http } from "../http/main";

export interface TmdbSettings {
  readonly token: string;
  readonly origin?: string;
  readonly recommendations?: {
    readonly totalMs: number;
    readonly bodyMs: number;
    readonly maxBytes: number;
    readonly ca?: string;
  };
}

const routes = { ...mediaRoutes, ...v4AccountMovieRecommendations };
type Routes = typeof routes;
type Route = keyof Routes;
interface Cancellation {
  signal?: AbortSignal;
}
type RequestOptions<R extends Route> = {
  [K in keyof Routes[R] as K extends "params" | "query" ? K : never]: Routes[R][K] extends z.ZodType
    ? z.input<Routes[R][K]>
    : never;
} & Cancellation;

// Dynamic execution stays unknown; the public signature derives input and parsed output below.
const schema: Schema = createSchema(routes, { strict: true });

function configure(settings: TmdbSettings) {
  const token = z.string().min(1).parse(settings.token);
  const origin = settings.origin ?? "https://api.themoviedb.org";
  const policy = settings.recommendations;
  const url = new URL(origin);
  const syntheticOrigin =
    url.origin === origin &&
    ["127.0.0.1", "[::1]"].includes(url.hostname) &&
    ["http:", "https:"].includes(url.protocol);
  if (
    policy
      ? !syntheticOrigin
      : origin !== "https://api.themoviedb.org" && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)
  )
    throw new Error("Invalid media origin");
  const $tmdb = createFetch({
    baseURL: origin,
    schema,
    throw: true,
    retry: 0,
    headers: { authorization: `Bearer ${token}` },
    customFetchImpl: Http.createTransport({
      origin,
      ...(policy
        ? {
            totalMs: policy.totalMs,
            bodyMs: policy.bodyMs,
            maxSuccessBytes: policy.maxBytes,
            maxErrorBytes: 512,
            ...(policy.ca ? { ca: policy.ca } : {}),
          }
        : { totalMs: 5000, bodyMs: 3000, maxSuccessBytes: 1048576 }),
    }),
  });
  return $tmdb;
}

const clients = new WeakMap<TmdbSettings, ReturnType<typeof configure>>();

function parseRequest(settings: TmdbSettings, route: Route, options: unknown) {
  if (!Object.hasOwn(routes, route)) throw new Error("Invalid TMDB request");
  const registration = routes[route];
  const parsed = z
    .strictObject({
      params: z.record(z.string(), z.unknown()).optional(),
      query: z.record(z.string(), z.unknown()).optional(),
      signal: z.instanceof(AbortSignal).optional(),
    })
    .safeParse(options);
  if (!parsed.success) throw new Error("Invalid TMDB request");
  if (
    (Object.hasOwn(parsed.data, "params") && !("params" in registration)) ||
    (Object.hasOwn(parsed.data, "query") && !("query" in registration))
  )
    throw new Error("Invalid TMDB request");
  if (
    Object.hasOwn(v4AccountMovieRecommendations, route) &&
    (!settings.recommendations ||
      !z
        .string()
        .regex(/^synthetic-[A-Za-z0-9_-]{1,64}$/)
        .safeParse(parsed.data.params?.account_object_id).success)
  )
    throw new Error("Invalid TMDB request");
  return parsed.data;
}

function request<R extends Route>(
  settings: TmdbSettings,
  route: R,
  options: RequestOptions<R>,
): Promise<z.output<Routes[R]["output"]>>;
async function request(settings: TmdbSettings, route: Route, options: unknown): Promise<unknown> {
  const { signal, params, query } = parseRequest(settings, route, options);
  let $tmdb = clients.get(settings);
  if (!$tmdb) {
    $tmdb = configure(settings);
    clients.set(settings, $tmdb);
  }
  const template: string = route;
  try {
    const data: unknown = await $tmdb(template, {
      ...(params ? { params } : {}),
      ...(query ? { query } : {}),
      ...(signal ? { signal } : {}),
    });
    return data;
  } catch {
    throw new Error("TMDB request failed");
  }
}

export const Tmdb = { request };
