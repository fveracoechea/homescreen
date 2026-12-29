import { queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import { MediaIdText, type ShowOutput } from "@homescreen/contracts/media/main";
import { Schema } from "effect";
import { runQueryEffect } from "../../../runtime";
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
    queryFn: ({ signal }) =>
      runQueryEffect(
        signal,
        function* () {
          if (!isMediaId(id)) return yield* new InvalidMediaId();

          const api = yield* MediaApiService;
          return yield* api.Show({ id: Number(id), region });
        },
        MediaApi.readForQuery,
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
