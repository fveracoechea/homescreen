import { mutationOptions, queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import { Effect } from "effect";
import { runQueryEffect, runtime, tvHost } from "../../../runtime";
import { TvHost } from "../../tv-host/main";

export const allSettingsDestination = tanstackQueryOptions({
  queryKey: ["tv-settings", tvHost.scope],
  queryFn: ({ signal }) =>
    runQueryEffect(signal, function* () {
      const host = yield* TvHost;
      return yield* host.allSettingsDestination;
    }),
  networkMode: "always",
  staleTime: 5_000,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export const openAllSettings = mutationOptions({
  mutationKey: ["open-all-settings"],
  mutationFn: () => runtime.runPromise(Effect.flatMap(TvHost, (host) => host.openAllSettings)),
  networkMode: "always",
  retry: false,
});

export const queryOptions = { allSettingsDestination };
