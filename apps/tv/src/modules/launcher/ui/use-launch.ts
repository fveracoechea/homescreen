import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import type { LaunchTarget } from "../../tv-host/main";
import { mutationOptions, type TvAdapter } from "../query-options/main";

export function useLaunch(adapter: TvAdapter, appId: string) {
  const request = useRef<AbortController | null>(null);
  const mutation = useMutation(mutationOptions.launch({ adapter, appId }));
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
