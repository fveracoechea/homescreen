import { Config, Effect, flow, Option, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { discoveryReads } from "./discovery-reads";
import { TmdbFilmNotFound, TmdbShowNotFound } from "./errors";
import type { TmdbShape } from "./main";
import { english, makeRead } from "./read";
import { startReadMetricsReporting } from "./read-metrics";
import {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MovieReleaseDatesResponse,
  MovieWatchProvidersResponse,
  TrendingAllResponse,
  TrendingMoviesResponse,
  TvSeriesAggregateCreditsResponse,
  TvSeriesContentRatingsResponse,
  TvSeriesDetailsResponse,
  TvSeriesWatchProvidersResponse,
} from "./v3.generated";

export const make = Effect.gen(function* () {
  const token = yield* Config.schema(
    Schema.Redacted(Schema.NonEmptyString),
    "TMDB_API_ACCESS_TOKEN",
  );
  const client = (yield* HttpClient.HttpClient).pipe(
    HttpClient.mapRequest(
      flow(
        HttpClientRequest.prependUrl("https://api.themoviedb.org"),
        HttpClientRequest.bearerToken(token),
      ),
    ),
  );
  yield* startReadMetricsReporting;
  const read = makeRead(client);
  const discovery = discoveryReads(read);
  const trendingToday = read(TrendingAllResponse, {
    operation: "trending-today",
    path: "/3/trending/all/day",
    urlParams: english,
  }).pipe(Effect.withSpan("Tmdb.trendingToday"));
  const catalog = Effect.fn("Tmdb.catalog")(function* (category: "trending" | "popular") {
    return yield* category === "popular"
      ? discovery.popular
      : read(TrendingMoviesResponse, {
          operation: "trending-movies",
          path: "/3/trending/movie/week",
          urlParams: english,
        });
  });

  const film = Effect.fn("Tmdb.film")(function* (id: number) {
    const path = `/3/movie/${id}`;
    const related = Effect.all(
      {
        credits: read(MovieCreditsResponse, {
          operation: "movie-credits",
          path: `${path}/credits`,
          urlParams: english,
        }),
        videos: discovery.movieVideos(id),
        providers: read(MovieWatchProvidersResponse, {
          operation: "movie-providers",
          path: `${path}/watch/providers`,
        }),
        releases: read(MovieReleaseDatesResponse, {
          operation: "movie-release-dates",
          path: `${path}/release_dates`,
        }).pipe(Effect.option),
      },
      { concurrency: "unbounded" },
    ).pipe(Effect.result);
    const [film, relatedResult] = yield* Effect.all(
      [
        read(MovieDetailsResponse, { operation: "movie-details", path, urlParams: english }).pipe(
          Effect.mapError((error) => (error.status === 404 ? new TmdbFilmNotFound() : error)),
        ),
        related,
      ],
      { concurrency: "unbounded" },
    );
    const { releases, ...responses } = yield* Effect.fromResult(relatedResult);
    return { ...responses, film, releases: Option.getOrNull(releases) };
  });

  const show = Effect.fn("Tmdb.show")(function* (id: number) {
    const path = `/3/tv/${id}`;
    const related = Effect.all(
      {
        credits: read(TvSeriesAggregateCreditsResponse, {
          operation: "tv-credits",
          path: `${path}/aggregate_credits`,
          urlParams: english,
        }),
        videos: discovery.tvVideos(id),
        providers: read(TvSeriesWatchProvidersResponse, {
          operation: "tv-providers",
          path: `${path}/watch/providers`,
        }),
        certifications: read(TvSeriesContentRatingsResponse, {
          operation: "tv-content-ratings",
          path: `${path}/content_ratings`,
        }).pipe(Effect.option),
      },
      { concurrency: "unbounded" },
    ).pipe(Effect.result);
    const [show, relatedResult] = yield* Effect.all(
      [
        read(TvSeriesDetailsResponse, { operation: "tv-details", path, urlParams: english }).pipe(
          Effect.mapError((error) => (error.status === 404 ? new TmdbShowNotFound() : error)),
        ),
        related,
      ],
      { concurrency: "unbounded" },
    );
    const { certifications, ...responses } = yield* Effect.fromResult(relatedResult);
    return { ...responses, show, certifications: Option.getOrNull(certifications) };
  });

  return {
    trendingToday,
    catalog,
    discovery,
    film,
    show,
  } satisfies TmdbShape;
});
