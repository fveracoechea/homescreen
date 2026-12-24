import { queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import { type WeatherOutput, WeatherUnavailable } from "@homescreen/contracts/media/main";
import { Effect } from "effect";
import { runtime } from "../../../runtime";
import { MediaApiService } from "../../media-api/main";

const interval = 15 * 60 * 1000;

function forecast() {
  return tanstackQueryOptions({
    queryKey: ["weather"],
    queryFn: ({ signal }) =>
      runtime.runPromise(
        Effect.gen(function* () {
          const api = yield* MediaApiService;
          const { weather } = yield* api.Weather({});
          return weather;
        }).pipe(
          Effect.catchTag("RpcClientError", () => new WeatherUnavailable()),
          Effect.catchDefect(() => new WeatherUnavailable()),
        ),
        { signal },
      ),
    networkMode: "always",
    staleTime: interval,
    refetchInterval: ({ state }) => (state.data === null ? false : interval),
    retry: false,
  });
}

export type WeatherReading = NonNullable<typeof WeatherOutput.Type.weather>;

export const queryOptions = { forecast };
