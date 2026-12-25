import { Effect, Schema } from "effect";
import { type FilmInput, FilmOutput } from "@homescreen/contracts/media/main";
import type { Tmdb } from "../tmdb/main";
import { FilmError } from "./errors";
import { detailFields } from "./normalize";

const decodeFilm = Schema.decodeUnknownEffect(FilmOutput);

export function readFilm(tmdb: Tmdb["Service"]) {
  return Effect.fn("MediaCatalog.film")(function* (input: typeof FilmInput.Type) {
    const { region = "US" } = input;
    const id = Number(input.id);
    const result = yield* tmdb
      .film(id)
      .pipe(
        Effect.mapError(
          (error) =>
            new FilmError(
              error._tag === "Tmdb.TmdbFilmNotFound"
                ? { reason: "not-found" }
                : { reason: error.reason, status: error.status },
            ),
        ),
      );
    const { film, credits, videos, providers } = result;
    if (film.id !== id || film.adult === true)
      return yield* new FilmError({ reason: "invalid-details" });
    if (!credits.cast || !credits.crew || !videos.results || !providers.results)
      return yield* new FilmError({ reason: "incomplete-details" });
    return yield* decodeFilm(detailFields({ ...result, region })).pipe(
      Effect.mapError(() => new FilmError({ reason: "invalid-details" })),
    );
  });
}
