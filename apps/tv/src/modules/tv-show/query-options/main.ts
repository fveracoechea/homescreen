import { queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import { MediaIdText, type ShowOutput } from "@homescreen/contracts/media/main";
import { Effect, Schema } from "effect";
import { QueryPolicy } from "../../../lib/query-policy";
import { runtime } from "../../../runtime";
import {
  InvalidMediaId,
  MediaApi,
  MediaApiService,
  type DetailQueryError,
} from "../../media-api/main";

export type LiveShowDetails = typeof ShowOutput.Type;

interface DetailInput {
  id?: string | undefined;
  region?: LiveShowDetails["region"] | undefined;
}

const isMediaId = Schema.is(MediaIdText);

function detail(input: DetailInput) {
  const { id, region = "US" } = input;
  return tanstackQueryOptions<LiveShowDetails, DetailQueryError>({
    queryKey: ["live-media", "show", id, region],
    queryFn: async ({ signal }) => {
      if (!isMediaId(id)) throw new InvalidMediaId();
      const exit = await runtime.runPromiseExit(
        Effect.gen(function* () {
          const api = yield* MediaApiService;
          return yield* api.Show({ id: Number(id), region });
        }),
        { signal },
      );
      return MediaApi.detailValue(exit);
    },
    ...QueryPolicy.liveRead,
  });
}

export const queryOptions = { detail };
