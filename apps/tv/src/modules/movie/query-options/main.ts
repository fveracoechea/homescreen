import { queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import { MediaIdText, type FilmInput, type FilmOutput } from "@homescreen/contracts/media/main";
import { Effect, Schema } from "effect";
import { runtime } from "../../../runtime";
import {
  InvalidMediaId,
  MediaApi,
  MediaApiService,
  type DetailQueryError,
} from "../../media-api/main";

export type LiveFilmDetails = typeof FilmOutput.Type;

interface DetailInput {
  id?: string | undefined;
  region?: (typeof FilmInput.Type)["region"];
}

const isMediaId = Schema.is(MediaIdText);

function detail(input: DetailInput) {
  const { id, region = "US" } = input;
  return tanstackQueryOptions<LiveFilmDetails, DetailQueryError>({
    queryKey: ["live-media", "film", id, region],
    queryFn: ({ signal }) => {
      if (!isMediaId(id)) throw new InvalidMediaId();
      return runtime.runPromise(
        MediaApi.readForQuery(
          Effect.gen(function* () {
            const api = yield* MediaApiService;
            return yield* api.Film({ id, region });
          }),
        ),
        { signal },
      );
    },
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
