import { Effect, Schema } from "effect";
import { ShowOutput, type ShowInput } from "@homescreen/contracts/media/main";
import type { Tmdb } from "../tmdb/main";
import { ShowError } from "./errors";
import { showDetail } from "./show";

export function readShow(tmdb: Tmdb["Service"]) {
  return Effect.fn("MediaCatalog.show")(function* (input: typeof ShowInput.Type) {
    const { id, region = "US" } = input;
    const result = yield* tmdb
      .show(id)
      .pipe(
        Effect.mapError(
          (error) =>
            new ShowError(
              error._tag === "Tmdb.TmdbShowNotFound"
                ? { reason: "not-found" }
                : { reason: error.reason, status: error.status },
            ),
        ),
      );
    const { show, credits, videos, providers } = result;
    if (show.id !== id || show.adult === true)
      return yield* new ShowError({ reason: "invalid-show" });
    if (!credits.cast || !videos.results || !providers.results)
      return yield* new ShowError({ reason: "incomplete-details" });
    return yield* Schema.decodeUnknownEffect(ShowOutput)(showDetail({ ...result, region })).pipe(
      Effect.mapError(() => new ShowError({ reason: "invalid-details" })),
    );
  });
}
