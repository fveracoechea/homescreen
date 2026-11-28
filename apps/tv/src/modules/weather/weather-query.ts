import { useQuery } from "@tanstack/preact-query";
import { hc } from "hono/client";
import type { MediaAppType } from "@homescreen/server/rpc";
import { Env } from "../../env";

const interval = 15 * 60 * 1000;

export function useWeather() {
  return useQuery({
    queryKey: ["weather"],
    queryFn: async ({ signal }) => {
      const api = hc<MediaAppType>(Env.apiUrl || location.origin);
      const response = await api.media.weather.$get({}, { init: { signal } });
      if (!response.ok) throw new Error("Weather is unavailable");
      return (await response.json()).weather ?? null;
    },
    networkMode: "always",
    staleTime: interval,
    refetchInterval: ({ state }) => (state.data === null ? false : interval),
    retry: false,
  });
}

export type WeatherReading = NonNullable<ReturnType<typeof useWeather>["data"]>;
