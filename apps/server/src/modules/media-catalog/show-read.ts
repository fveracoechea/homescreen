import { Effect, Schema } from "effect";
import { ShowOutput, type ShowInput } from "@homescreen/contracts/media/main";
import type { Tmdb } from "../tmdb/main";
import { showDetail } from "./show";

export class ShowError extends Schema.TaggedError<ShowError, { readonly brand: unique symbol }>()(
  "ShowError",
  {
    reason: Schema.Literals([
      "not-found",
      "invalid-show",
      "incomplete-details",
      "invalid-details",
      "invalid-response",
      "HttpClientError",
      "TimeoutError",
    ]),
  },
) {}

export function readShow(tmdb: Tmdb["Service"]) {
  return Effect.fn("MediaCatalog.show")(function* ({ id, region = "US" }: typeof ShowInput.Type) {
    const result = yield* tmdb.show(id).pipe(
      Effect.mapError(
        (error) =>
          new ShowError({
            reason: error._tag === "TmdbShowNotFound" ? "not-found" : error.reason,
          }),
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
