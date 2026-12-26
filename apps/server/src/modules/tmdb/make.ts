import { Config, Effect, flow, Option, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { discoveryReads } from "./discovery-reads";
import { explore } from "./explore";
import { TmdbFilmNotFound, TmdbShowNotFound } from "./errors";
import type { TmdbShape } from "./main";
import { english, makeRead } from "./read";
import { videoReads } from "./videos";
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
  const read = yield* makeRead(client);
  const discovery = discoveryReads(read);
  const videos = yield* videoReads(read);
  const trendingToday = read({
    schema: TrendingAllResponse,
    operation: "trending-today",
    path: "/3/trending/all/day",
    urlParams: english,
  }).pipe(Effect.withSpan("Tmdb.trendingToday"));
  const catalog = Effect.fn("Tmdb.catalog")(function* (category: "trending" | "popular") {
    return yield* category === "popular"
      ? discovery.popular
      : read({
          schema: TrendingMoviesResponse,
          operation: "trending-movies",
          path: "/3/trending/movie/week",
          urlParams: english,
        });
  });

  const film = Effect.fn("Tmdb.film")(function* (id: number) {
    const path = `/3/movie/${id}`;
    const related = Effect.all(
      {
        credits: read({
          schema: MovieCreditsResponse,
          operation: "movie-credits",
          path: `${path}/credits`,
          urlParams: english,
        }),
        videos: videos.movie(id),
        providers: read({
          schema: MovieWatchProvidersResponse,
          operation: "movie-providers",
          path: `${path}/watch/providers`,
        }),
        releases: read({
          schema: MovieReleaseDatesResponse,
          operation: "movie-release-dates",
          path: `${path}/release_dates`,
        }).pipe(Effect.option),
      },
      { concurrency: "unbounded" },
    ).pipe(Effect.result);
    const [film, relatedResult] = yield* Effect.all(
      [
        read({
          schema: MovieDetailsResponse,
          operation: "movie-details",
          path,
          urlParams: english,
        }).pipe(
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
        credits: read({
          schema: TvSeriesAggregateCreditsResponse,
          operation: "tv-credits",
          path: `${path}/aggregate_credits`,
          urlParams: english,
        }),
        videos: videos.show(id),
        providers: read({
          schema: TvSeriesWatchProvidersResponse,
          operation: "tv-providers",
          path: `${path}/watch/providers`,
        }),
        certifications: read({
          schema: TvSeriesContentRatingsResponse,
          operation: "tv-content-ratings",
          path: `${path}/content_ratings`,
        }).pipe(Effect.option),
      },
      { concurrency: "unbounded" },
    ).pipe(Effect.result);
    const [show, relatedResult] = yield* Effect.all(
      [
        read({
          schema: TvSeriesDetailsResponse,
          operation: "tv-details",
          path,
          urlParams: english,
        }).pipe(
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
    explore: explore(read),
    catalog,
    discovery,
    videos,
    film,
    show,
  } satisfies TmdbShape;
});
