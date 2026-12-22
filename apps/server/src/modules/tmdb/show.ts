import { Effect, Option, Schema } from "effect";
import type { TmdbError } from "./errors";
import { english, type TmdbRead } from "./read";
import {
  TvSeriesAggregateCreditsResponse,
  TvSeriesContentRatingsResponse,
  TvSeriesDetailsResponse,
  TvSeriesVideosResponse,
  TvSeriesWatchProvidersResponse,
} from "./v3.generated";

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

export function showReads(read: TmdbRead): ShowReads {
  const show = Effect.fn("Tmdb.show")(function* (id: number) {
    const path = `/3/tv/${id}`;
    const related = Effect.all(
      {
        credits: read(TvSeriesAggregateCreditsResponse, `${path}/aggregate_credits`, english),
        videos: read(TvSeriesVideosResponse, `${path}/videos`, english),
        providers: read(TvSeriesWatchProvidersResponse, `${path}/watch/providers`),
        certifications: read(TvSeriesContentRatingsResponse, `${path}/content_ratings`).pipe(
          Effect.option,
        ),
      },
      { concurrency: "unbounded" },
    ).pipe(Effect.result);
    const [show, relatedResult] = yield* Effect.all(
      [
        read(TvSeriesDetailsResponse, path, english).pipe(
          Effect.mapError((error) => (error.status === 404 ? new TmdbShowNotFound() : error)),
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
