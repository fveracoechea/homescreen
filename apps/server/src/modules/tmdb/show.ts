import { Effect, Option, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { TmdbError } from "./errors";
import {
  TvSeriesAggregateCreditsResponse,
  TvSeriesContentRatingsResponse,
  TvSeriesDetailsResponse,
  TvSeriesVideosResponse,
  TvSeriesWatchProvidersResponse,
} from "./show.generated";

class TmdbShowNotFound extends Schema.TaggedError<
  TmdbShowNotFound,
  { readonly brand: unique symbol }
>()("TmdbShowNotFound", {}) {}

interface ShowResponses {
  show: typeof TvSeriesDetailsResponse.Type;
  credits: typeof TvSeriesAggregateCreditsResponse.Type;
  videos: typeof TvSeriesVideosResponse.Type;
  providers: typeof TvSeriesWatchProvidersResponse.Type;
  certifications: typeof TvSeriesContentRatingsResponse.Type | null;
}

export interface ShowReads {
  show(id: number): Effect.Effect<ShowResponses, TmdbError | TmdbShowNotFound>;
}

export function showReads(client: HttpClient.HttpClient): ShowReads {
  function read<S extends Schema.ConstraintDecoder<unknown, never>>(
    schema: S,
    path: string,
    localized: boolean,
  ) {
    return client
      .get(path, localized ? { urlParams: { language: "en-US" } } : {})
      .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)), Effect.timeout("5 seconds"));
  }

  function unavailable(
    cause: Schema.SchemaError | { readonly _tag: "HttpClientError" | "TimeoutError" },
  ) {
    return new TmdbError({
      reason: Schema.isSchemaError(cause) ? "invalid-response" : cause._tag,
    });
  }

  const show = Effect.fn("Tmdb.show")(function* (id: number) {
    const path = `/3/tv/${id}`;
    const related = Effect.all(
      {
        credits: read(TvSeriesAggregateCreditsResponse, `${path}/aggregate_credits`, true),
        videos: read(TvSeriesVideosResponse, `${path}/videos`, true),
        providers: read(TvSeriesWatchProvidersResponse, `${path}/watch/providers`, false),
        certifications: read(TvSeriesContentRatingsResponse, `${path}/content_ratings`, false).pipe(
          Effect.option,
        ),
      },
      { concurrency: "unbounded" },
    ).pipe(Effect.mapError(unavailable), Effect.result);
    const [show, relatedResult] = yield* Effect.all(
      [
        read(TvSeriesDetailsResponse, path, true).pipe(
          Effect.mapError((cause) =>
            cause._tag === "HttpClientError" &&
            cause.reason._tag === "StatusCodeError" &&
            cause.reason.response.status === 404
              ? new TmdbShowNotFound()
              : unavailable(cause),
          ),
        ),
        related,
      ],
      { concurrency: "unbounded" },
    );
    const { certifications, ...responses } = yield* Effect.fromResult(relatedResult);
    return { ...responses, show, certifications: Option.getOrNull(certifications) };
  });
  return { show };
}
