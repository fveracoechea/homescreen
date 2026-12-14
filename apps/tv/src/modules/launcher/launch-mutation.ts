import { useEffect, useRef } from "react";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import { Effect } from "effect";
import { runtime } from "../../runtime";
import { TvHost, type LaunchTarget } from "../tv-host/main";
import { scopeFor } from "./checks";
import type { TvAdapter } from "./host";

interface LaunchRequest {
  signal: AbortSignal;
  params?: LaunchTarget["params"];
}

function launchOptions(adapter: TvAdapter, appId: string) {
  return mutationOptions({
    mutationKey: ["launcher-launch", adapter.scope, scopeFor(adapter), appId],
    mutationFn: async ({ signal, params }: LaunchRequest) => {
      // Query can start the mutation after the control has already unmounted.
      if (signal.aborted) throw signal.reason ?? new Error("TV request cancelled.");
      const target = params === undefined ? { appId } : { appId, params };
      if (adapter.launch) return adapter.launch({ ...target, signal });
      return runtime.runPromise(
        Effect.gen(function* () {
          const host = yield* TvHost;
          yield* host.launch(target);
        }),
        { signal },
      );
    },
    networkMode: "always",
    retry: false,
  });
}

export function useLaunch(adapter: TvAdapter, appId: string) {
  const request = useRef<AbortController | null>(null);
  const mutation = useMutation(launchOptions(adapter, appId));
  useEffect(function cancelLaunchOnUnmount() {
    return () => request.current?.abort();
  }, []);

  function start(params?: LaunchTarget["params"]) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    mutation
      .mutateAsync({ signal: controller.signal, params })
      .catch(() => {})
      .finally(() => {
        request.current = null;
      });
  }

  return { mutation, start };
}
