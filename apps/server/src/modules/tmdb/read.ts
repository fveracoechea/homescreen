import { Effect, type Schema } from "effect";
import { HttpClient } from "effect/http";
import { Provider } from "../provider/main";
import { TmdbError } from "./errors";

export const english = { language: "en-US" };

export const englishPageOne = { ...english, page: 1 };

type ReadOperation =
  | "title-search"
  | "title-browse"
  | "trending-today"
  | "trending-week"
  | "trending-movies"
  | "tv-on-the-air"
  | "movie-popular"
  | "movies-in-theaters"
  | "movies-available"
  | "movie-details"
  | "movie-credits"
  | "movie-videos"
  | "movie-providers"
  | "movie-release-dates"
  | "tv-details"
  | "tv-credits"
  | "tv-videos"
  | "tv-providers"
  | "tv-content-ratings";

interface ReadInput<S> {
  readonly schema: S;
  readonly operation: ReadOperation;
  readonly path: string;
  readonly urlParams?: Record<string, string | number | boolean>;
  readonly videoKey?: string | undefined;
}

export interface TmdbRead {
  <S extends Schema.ConstraintDecoder<unknown, never>>(
    input: ReadInput<S>,
  ): Effect.Effect<S["Type"], TmdbError>;
}

export const makeRead = Effect.fnUntraced(function* (client: HttpClient.HttpClient) {
  const scopedClient = HttpClient.withScope(client);
  const cooldown = Provider.makeCooldown();
  const { measure, startReporting } = Provider.makeReadMetrics<ReadOperation>({
    prefix: "tmdb",
    report: "TMDB metrics",
    intervalSetting: "TMDB_METRICS_LOG_INTERVAL_MS",
    trackVideoOverlap: true,
  });
  yield* startReporting;
  const read: TmdbRead = (input) => {
    const { operation, path, urlParams, schema, videoKey } = input;
    return Provider.read({
      cooldown,
      measure,
      operation,
      request: scopedClient.get(path, urlParams ? { urlParams } : undefined),
      schema,
      timeout: "5 seconds",
      videoKey,
    }).pipe(Effect.mapError((cause) => new TmdbError(cause)));
  };
  return read;
});
