import { Cache, Effect } from "effect";
import { english, type TmdbRead } from "./read";
import { MovieVideosResponse, TvSeriesVideosResponse } from "./v3.generated";

const cacheOptions = { capacity: 32, timeToLive: () => 0 };

export const videoReads = Effect.fnUntraced(function* (read: TmdbRead) {
  const movies = yield* Cache.makeWith(
    (id: number) =>
      read({
        schema: MovieVideosResponse,
        operation: "movie-videos",
        path: `/3/movie/${id}/videos`,
        urlParams: english,
        videoKey: `movie:${id}:${english.language}`,
      }),
    cacheOptions,
  );
  const shows = yield* Cache.makeWith(
    (id: number) =>
      read({
        schema: TvSeriesVideosResponse,
        operation: "tv-videos",
        path: `/3/tv/${id}/videos`,
        urlParams: english,
        videoKey: `tv:${id}:${english.language}`,
      }),
    cacheOptions,
  );
  return {
    movie: Effect.fn("Tmdb.videos.movie")((id: number) => Cache.get(movies, id)),
    show: Effect.fn("Tmdb.videos.show")((id: number) => Cache.get(shows, id)),
  };
});
