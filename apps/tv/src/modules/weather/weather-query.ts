import { useQuery } from "@tanstack/react-query";
import { WeatherUnavailable } from "@homescreen/contracts/media/main";
import { Effect } from "effect";
import { runtime } from "../../runtime";
import { MediaApi } from "../media-api/main";

const interval = 15 * 60 * 1000;

export function useWeather() {
  return useQuery({
    queryKey: ["weather"],
    queryFn: ({ signal }) =>
      runtime.runPromise(
        Effect.gen(function* () {
          const api = yield* MediaApi;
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

export type WeatherReading = NonNullable<ReturnType<typeof useWeather>["data"]>;
