import { queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import type { WeatherOutput } from "@homescreen/contracts/media/main";
import { Effect } from "effect";
import { runtime } from "../../../runtime";
import { MediaApi, MediaApiService } from "../../media-api/main";

const interval = 15 * 60 * 1000;

function forecast() {
  return tanstackQueryOptions({
    queryKey: ["weather"],
    queryFn: ({ signal }) =>
      runtime.runPromise(
        MediaApi.readWeatherForQuery(
          Effect.gen(function* () {
            const api = yield* MediaApiService;
            const { weather } = yield* api.Weather({});
            return weather;
          }),
        ),
        { signal },
      ),
    networkMode: "always",
    staleTime: interval,
    enabled: MediaApi.shouldRead,
    refetchOnReconnect: MediaApi.canRecover,
    refetchInterval: (read) =>
      MediaApi.canRecover(read) || (read.state.status === "success" && read.state.data !== null)
        ? interval
        : false,
    retry: false,
  });
}

export type WeatherReading = NonNullable<typeof WeatherOutput.Type.weather>;

export const queryOptions = { forecast };
