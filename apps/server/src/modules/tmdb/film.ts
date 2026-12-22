import { Effect, Option } from "effect";
import { type TmdbError, TmdbFilmNotFound } from "./errors";
import { english, type TmdbRead } from "./read";
import {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MovieReleaseDatesResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
} from "./v3.generated";

interface FilmResponses {
  film: typeof MovieDetailsResponse.Type;
  credits: typeof MovieCreditsResponse.Type;
  videos: typeof MovieVideosResponse.Type;
  providers: typeof MovieWatchProvidersResponse.Type;
  releases: typeof MovieReleaseDatesResponse.Type | null;
}

export interface FilmReads {
  film(id: number): Effect.Effect<FilmResponses, TmdbError | TmdbFilmNotFound>;
}

export function filmReads(read: TmdbRead): FilmReads {
  const film = Effect.fn("Tmdb.film")(function* (id: number) {
    const path = `/3/movie/${id}`;
    const related = Effect.all(
      {
        credits: read(MovieCreditsResponse, `${path}/credits`, english),
        videos: read(MovieVideosResponse, `${path}/videos`, english),
        providers: read(MovieWatchProvidersResponse, `${path}/watch/providers`),
        releases: read(MovieReleaseDatesResponse, `${path}/release_dates`).pipe(Effect.option),
      },
      { concurrency: "unbounded" },
    ).pipe(Effect.result);
    const [film, relatedResult] = yield* Effect.all(
      [
        read(MovieDetailsResponse, path, english).pipe(
          Effect.mapError((error) => (error.status === 404 ? new TmdbFilmNotFound() : error)),
        ),
        related,
      ],
      { concurrency: "unbounded" },
    );
    const { releases, ...responses } = yield* Effect.fromResult(relatedResult);
    return { ...responses, film, releases: Option.getOrNull(releases) };
  });
  return { film };
}
