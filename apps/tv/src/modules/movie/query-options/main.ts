import { queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import {
  FilmOutput,
  MediaIdText,
  type FilmInput,
  type MediaUnavailable,
} from "@homescreen/contracts/media/main";
import { Effect, Schema } from "effect";
import { runtime } from "../../../runtime";
import { MediaApi, MediaApiService } from "../../media-api/main";

export type LiveFilmDetails = typeof FilmOutput.Type;

export const MovieRead = Schema.TaggedUnion({
  Found: { details: FilmOutput },
  NotFound: {},
  InvalidLink: {},
});

interface DetailInput {
  id?: string | undefined;
  region?: (typeof FilmInput.Type)["region"];
}

const isMediaId = Schema.is(MediaIdText);

function detail(input: DetailInput) {
  const { id, region = "US" } = input;
  return tanstackQueryOptions<typeof MovieRead.Type, MediaUnavailable>({
    queryKey: ["live-media", "film", id, region],
    queryFn: ({ signal }) =>
      runtime.runQuery(
        Effect.gen(function* () {
          if (!isMediaId(id)) return MovieRead.cases.InvalidLink.make({});

          const api = yield* MediaApiService;
          return yield* api.Film({ id, region }).pipe(
            MediaApi.readForQuery,
            Effect.map((details) => MovieRead.cases.Found.make({ details })),
            Effect.catchTag("MediaNotFound", () =>
              Effect.succeed(MovieRead.cases.NotFound.make({})),
            ),
          );
        }),
        { signal },
      ),
    networkMode: "always",
    staleTime: 120000,
    retry: false,
    enabled: MediaApi.shouldRead,
    refetchOnReconnect: MediaApi.canRecover,
    refetchInterval: (read) =>
      MediaApi.canRecover(read) && read.state.fetchStatus === "idle" ? 30000 : false,
  });
}

export const queryOptions = { detail };
