import { queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import { MediaIdText, type FilmInput, type FilmOutput } from "@homescreen/contracts/media/main";
import { Effect, Schema } from "effect";
import { QueryPolicy } from "../../../lib/query-policy";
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
    queryFn: async ({ signal }) => {
      if (!isMediaId(id)) throw new InvalidMediaId();
      const exit = await runtime.runPromiseExit(
        Effect.gen(function* () {
          const api = yield* MediaApiService;
          return yield* api.Film({ id, region });
        }),
        { signal },
      );
      return MediaApi.detailValue(exit);
    },
    ...QueryPolicy.liveRead,
  });
}

export const queryOptions = { detail };
