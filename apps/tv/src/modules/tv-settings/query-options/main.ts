import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { Effect } from "effect";
import { runtime, tvHost } from "../../../runtime";
import { TvHost } from "../../tv-host/main";

export const allSettingsDestination = queryOptions({
  queryKey: ["tv-settings", tvHost.scope],
  queryFn: ({ signal }) =>
    runtime.runPromise(
      Effect.flatMap(TvHost, (host) => host.allSettingsDestination),
      { signal },
    ),
  networkMode: "always",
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
