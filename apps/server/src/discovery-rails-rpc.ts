import { Effect } from "effect";
import { MediaUnavailable } from "@homescreen/contracts/media/main";
import type { MediaCatalog } from "./modules/media-catalog/main";

export function discoveryHandler(read: MediaCatalog["Service"]["discovery"]) {
  return (input: Parameters<typeof read>[0]) =>
    read(input).pipe(
      Effect.tapError((error) => Effect.logWarning("Discovery unavailable", error.reason)),
      Effect.mapError(() => new MediaUnavailable()),
      Effect.catchDefect(
        Effect.fnUntraced(function* () {
          yield* Effect.logError("Discovery unavailable: defect");
          return yield* new MediaUnavailable();
        }),
      ),
    );
}
