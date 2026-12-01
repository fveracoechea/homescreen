import { Effect, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { TmdbError, TmdbFilmNotFound } from "./errors";
import {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MovieReleaseDatesResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
} from "./film.generated";

export function filmRequests(client: HttpClient.HttpClient) {
  const read = <S extends Schema.ConstraintDecoder<unknown, never>>(
    path: string,
    schema: S,
    localized: boolean,
    reportsNotFound = false,
  ) =>
    client.get(path, localized ? { urlParams: { language: "en-US" } } : undefined).pipe(
      Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
      Effect.timeout("5 seconds"),
      Effect.mapError((cause) => {
        if (Schema.isSchemaError(cause)) return new TmdbError({ reason: "invalid-response" });
        if (
          reportsNotFound &&
          cause._tag === "HttpClientError" &&
          cause.reason._tag === "StatusCodeError" &&
          cause.reason.response.status === 404
        )
          return new TmdbFilmNotFound();
        return new TmdbError({ reason: cause._tag });
      }),
    );

  return {
    movie: (id: string) => read(`/3/movie/${id}`, MovieDetailsResponse, true, true),
    movieCredits: (id: string) => read(`/3/movie/${id}/credits`, MovieCreditsResponse, true),
    movieVideos: (id: string) => read(`/3/movie/${id}/videos`, MovieVideosResponse, true),
    movieWatchProviders: (id: string) =>
      read(`/3/movie/${id}/watch/providers`, MovieWatchProvidersResponse, false),
    movieReleaseDates: (id: string) =>
      read(`/3/movie/${id}/release_dates`, MovieReleaseDatesResponse, false),
  };
}
