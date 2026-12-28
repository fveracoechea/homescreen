import { createStore, useSelector } from "@tanstack/react-store";
import { tvHost, watchHdmiInputs } from "../../runtime";
import {
  DiscoveryEvent,
  freshInputs,
  initialState,
  transition,
  type DiscoveryState,
} from "./state";
import type { HdmiInput } from "../tv-host/main";

const inactive = {
  get: (): DiscoveryState => initialState,
  subscribe: () => ({ unsubscribe() {} }),
};

function makeDiscovery(browser: Window) {
  const { document } = browser;
  const store = createStore<DiscoveryState>(initialState);
  let subscribers = 0;
  let nextWatchId = 0;
  let request: AbortController | undefined;

  function dispatch(event: DiscoveryEvent) {
    store.setState((state) => transition({ state, event }));
  }

  function pause() {
    const previous = request;
    request = undefined;
    dispatch(DiscoveryEvent.Paused());
    previous?.abort();
  }

  function refresh() {
    if (subscribers === 0) return;
    if (document.hidden) {
      pause();
      return;
    }
    const previous = request;
    const controller = new AbortController();
    const watchId = ++nextWatchId;
    request = controller;
    dispatch(DiscoveryEvent.WatchStarted({ watchId }));
    previous?.abort();
    watchHdmiInputs({
      signal: controller.signal,
      onSnapshot: (inputs) => dispatch(DiscoveryEvent.SnapshotReceived({ watchId, inputs })),
    }).catch((error: unknown) => {
      dispatch(
        DiscoveryEvent.WatchFailed({
          watchId,
          error: error instanceof Error ? error : new Error(),
        }),
      );
    });
  }

  return {
    get: () => store.get(),
    refresh,
    subscribe(this: void, listener: (state: DiscoveryState) => void) {
      const subscription = store.subscribe(listener);
      if (++subscribers === 1) {
        document.addEventListener("visibilitychange", refresh);
        document.addEventListener("webOSRelaunch", refresh);
        browser.addEventListener("pagehide", pause);
        browser.addEventListener("pageshow", refresh);
        refresh();
      }
      return {
        unsubscribe() {
          subscription.unsubscribe();
          if (--subscribers !== 0) return;
          document.removeEventListener("visibilitychange", refresh);
          document.removeEventListener("webOSRelaunch", refresh);
          browser.removeEventListener("pagehide", pause);
          browser.removeEventListener("pageshow", refresh);
          pause();
        },
      };
    },
  };
}

const discoveries = new WeakMap<Window, ReturnType<typeof makeDiscovery>>();

function discoveryFor(browser: Window) {
  let discovery = discoveries.get(browser);
  if (!discovery) {
    discovery = makeDiscovery(browser);
    discoveries.set(browser, discovery);
  }
  return discovery;
}

function useSnapshot() {
  const state = useSelector(tvHost.kind === "unsupported" ? inactive : discoveryFor(window));
  return {
    inputs: "inputs" in state ? state.inputs : undefined,
    error: state._tag === "Failed" ? state.error : undefined,
    fresh: freshInputs(state) !== undefined,
  };
}

function useFreshInputs(enabled: boolean) {
  return useSelector(
    enabled && tvHost.kind !== "unsupported" ? discoveryFor(window) : inactive,
    freshInputs,
  );
}

function findFreshInput(input: HdmiInput) {
  return freshInputs(discoveryFor(window).get())?.find((row) => row.inputId === input.inputId);
}

function refresh() {
  discoveryFor(window).refresh();
}

export const HdmiDiscovery = { useSnapshot, useFreshInputs, findFreshInput, refresh };
