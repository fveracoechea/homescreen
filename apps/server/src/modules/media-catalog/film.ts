import { Effect, Fiber, Option, Schema } from "effect";
import { type FilmInput, FilmOutput } from "@homescreen/contracts/media/main";
import type { Tmdb } from "../tmdb/main";
import { FilmError } from "./errors";
import { detailFields } from "./normalize";

const decodeFilm = Schema.decodeUnknownEffect(FilmOutput);

export function readFilm(tmdb: Tmdb["Service"]) {
  return Effect.fn("MediaCatalog.film")(
    function* ({ id, region = "US" }: typeof FilmInput.Type) {
      const extras = yield* Effect.forkChild(
        Effect.all(
          {
            credits: tmdb.movieCredits(id),
            videos: tmdb.movieVideos(id),
            providers: tmdb.movieWatchProviders(id),
            releases: Effect.option(tmdb.movieReleaseDates(id)),
          },
          { concurrency: "unbounded" },
        ),
      );
      const film = yield* tmdb.movie(id);
      if (film.id !== Number(id) || film.adult === true)
        return yield* new FilmError({ reason: "invalid-details" });
      const { credits, videos, providers, releases } = yield* Fiber.join(extras);
      if (!credits.cast || !credits.crew || !videos.results || !providers.results)
        return yield* new FilmError({ reason: "incomplete-details" });
      return yield* decodeFilm(
        detailFields({
          film,
          credits,
          videos,
          providers,
          releases: Option.getOrNull(releases),
          region,
        }),
      );
    },
    Effect.mapError((error) =>
      error instanceof FilmError
        ? error
        : new FilmError({
            reason: Schema.isSchemaError(error)
              ? "invalid-details"
              : error._tag === "TmdbFilmNotFound"
                ? "not-found"
                : error.reason,
          }),
    ),
  );
}
