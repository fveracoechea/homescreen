import { Effect } from "effect";
import { MediaNotFound, MediaUnavailable, type ShowInput } from "@homescreen/contracts/media/main";
import type { MediaCatalog } from "./modules/media-catalog/main";

export function handleShow(catalog: MediaCatalog["Service"], input: typeof ShowInput.Type) {
  return catalog.show(input).pipe(
    Effect.catch(
      Effect.fnUntraced(function* (error) {
        if (error.reason === "not-found") return yield* new MediaNotFound({ id: input.id });
        yield* Effect.logWarning("Show unavailable", error.reason);
        return yield* new MediaUnavailable();
      }),
    ),
    Effect.catchDefect(
      Effect.fnUntraced(function* () {
        yield* Effect.logError("Show unavailable: defect");
        return yield* new MediaUnavailable();
      }),
    ),
  );
}
