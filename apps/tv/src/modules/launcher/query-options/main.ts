import {
  queryOptions as tanstackQueryOptions,
  mutationOptions as tanstackMutationOptions,
} from "@tanstack/react-query";
import { Effect } from "effect";
import { runtime } from "../../../runtime";
import { TvHost, type LaunchTarget } from "../../tv-host/main";
import type { TvAdapter } from "./host";

export type { TvAdapter, TargetRequest } from "./host";

const scopes = new WeakMap<TvAdapter, number>();
let nextScope = 0;

export function scopeFor(adapter: TvAdapter): number {
  let scope = scopes.get(adapter);
  if (scope === undefined) {
    scope = nextScope++;
    scopes.set(adapter, scope);
  }
  return scope;
}

function scopeKey(adapter: TvAdapter) {
  return ["launcher", adapter.scope, scopeFor(adapter)] as const;
}

interface CheckInput {
  adapter: TvAdapter;
  appId: string;
  enabled?: boolean;
}

function check(input: CheckInput) {
  const { adapter, appId } = input;
  return tanstackQueryOptions({
    queryKey: [...scopeKey(adapter), appId],
    queryFn: async ({ signal }) => {
      if (adapter.check) return adapter.check({ appId, signal });
      return runtime.runPromise(
        Effect.gen(function* () {
          const host = yield* TvHost;
          return yield* host.check(appId);
        }),
        { signal },
      );
    },
    enabled: input.enabled !== false && adapter.kind !== "unsupported",
    networkMode: "always",
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

function checkCustom(input: CheckInput) {
  const { adapter, appId } = input;
  return tanstackQueryOptions({
    ...check(input),
    queryKey: ["launcher-custom-check", adapter.scope, scopeFor(adapter), appId],
    enabled: false,
  });
}

interface LaunchRequest {
  signal: AbortSignal;
  params?: LaunchTarget["params"];
}

function launch(input: CheckInput) {
  const { adapter, appId } = input;
  return tanstackMutationOptions({
    mutationKey: ["launcher-launch", adapter.scope, scopeFor(adapter), appId],
    mutationFn: async ({ signal, params }: LaunchRequest) => {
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

export const queryOptions = { check, checkCustom, scopeKey };

export const mutationOptions = { launch };
