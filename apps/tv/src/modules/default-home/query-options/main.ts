import { mutationOptions, queryOptions as tanstackQueryOptions } from "@tanstack/react-query";
import { Effect } from "effect";
import { runQueryEffect, runtime, tvHost } from "../../../runtime";
import { TvHost } from "../../tv-host/main";

export const homeStatus = tanstackQueryOptions({
  queryKey: ["default-home", tvHost.scope],
  queryFn: ({ signal }) =>
    runQueryEffect(signal, function* () {
      const host = yield* TvHost;
      return yield* host.homeInfo;
    }),
  enabled: tvHost.kind !== "unsupported",
  staleTime: 5_000,
  networkMode: "always",
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export const openHomeChooser = mutationOptions({
  mutationKey: ["open-home-chooser"],
  mutationFn: () =>
    runtime.runPromise(
      Effect.flatMap(TvHost, (host) => host.launch({ appId: "org.webosbrew.homechooser" })),
    ),
  networkMode: "always",
  retry: false,
});

export const queryOptions = { status: homeStatus };
