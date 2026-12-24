import { Config, Effect, flow, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { filmReads } from "./film";
import { english, makeRead } from "./read";
import { showReads } from "./show";
import { TrendingAllResponse, TrendingMoviesResponse } from "./v3.generated";
import { discoveryReads } from "./discovery-reads";
import type { TmdbShape } from "./main";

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
    HttpClient.filterStatusOk,
  );
  const read = makeRead(client);
  const discovery = discoveryReads(read);
  const trendingToday = read(TrendingAllResponse, "/3/trending/all/day", english).pipe(
    Effect.withSpan("Tmdb.trendingToday"),
  );
  const catalog = Effect.fn("Tmdb.catalog")(function* (category: "trending" | "popular") {
    return yield* category === "popular"
      ? discovery.popular
      : read(TrendingMoviesResponse, "/3/trending/movie/week", english);
  });
  return {
    trendingToday,
    catalog,
    discovery,
    ...filmReads(read),
    ...showReads(read),
  } satisfies TmdbShape;
});
