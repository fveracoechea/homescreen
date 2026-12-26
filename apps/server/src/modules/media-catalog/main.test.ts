import { expect, test } from "bun:test";
import { Effect, Layer } from "effect";
import { EffectTest } from "../../lib/effect-test";
import { Tmdb } from "../tmdb/main";
import { MediaCatalog } from "./main";

const unexpectedDiscoveryRead = Effect.die(new Error("Unexpected TMDB discovery read"));

test("the catalog filters adult titles before applying its page limit", () =>
  EffectTest.run({
    layer: MediaCatalog.layerNoDeps.pipe(
      Layer.provide(
        Layer.mock(Tmdb, {
          explore: () => unexpectedDiscoveryRead,
          discovery: {
            trendingWeek: unexpectedDiscoveryRead,
            onTheAir: unexpectedDiscoveryRead,
            popular: unexpectedDiscoveryRead,
            inTheaters: () => unexpectedDiscoveryRead,
            availableMovies: () => unexpectedDiscoveryRead,
          },
          videos: {
            movie: () => unexpectedDiscoveryRead,
            show: () => unexpectedDiscoveryRead,
          },
          catalog: (category) => {
            expect(category).toBe("trending");
            return Effect.succeed({
              results: [
                { id: 99, adult: true, title: "Adult" },
                ...Array.from({ length: 22 }, (_, index) => ({
                  id: index + 1,
                  title: `Movie ${index}`,
                })),
              ],
            });
          },
        }),
      ),
    ),
    effect: Effect.gen(function* () {
      const catalog = yield* MediaCatalog;
      const result = yield* catalog.catalog({});
      expect(result.items.map((item) => item.id)).toEqual(
        Array.from({ length: 20 }, (_, index) => index + 1),
      );
    }),
  }));
