import { useSyncExternalStore } from "react";
import { tvHost, watchHdmiInputs } from "../../runtime";
import type { HdmiInput } from "../tv-host/main";

interface Snapshot {
  readonly inputs?: readonly HdmiInput[];
  readonly fresh: boolean;
  readonly error?: Error;
}

const idle: Snapshot = { fresh: false };
const inactive = { getSnapshot: () => idle, subscribe: () => () => {} };

function makeDiscovery(browser: Window) {
  const { document } = browser;
  const listeners = new Set<() => void>();
  let snapshot = idle;
  let request: AbortController | undefined;

  function publish(next: Snapshot) {
    snapshot = next;
    for (const listener of listeners) listener();
  }

  function stop() {
    request?.abort();
    request = undefined;
    publish(snapshot.inputs ? { inputs: snapshot.inputs, fresh: false } : idle);
  }

  function refresh() {
    stop();
    if (document.hidden) return;
    const controller = new AbortController();
    const { signal } = controller;
    request = controller;
    watchHdmiInputs({
      signal,
      onSnapshot(inputs) {
        if (!signal.aborted) publish({ inputs, fresh: true });
      },
    }).catch((error: unknown) => {
      if (!signal.aborted)
        publish({ ...snapshot, fresh: false, error: error instanceof Error ? error : new Error() });
    });
  }

  return {
    getSnapshot: () => snapshot,
    refresh,
    subscribe(this: void, listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        document.addEventListener("visibilitychange", refresh);
        document.addEventListener("webOSRelaunch", refresh);
        browser.addEventListener("pagehide", stop);
        browser.addEventListener("pageshow", refresh);
        refresh();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size !== 0) return;
        document.removeEventListener("visibilitychange", refresh);
        document.removeEventListener("webOSRelaunch", refresh);
        browser.removeEventListener("pagehide", stop);
        browser.removeEventListener("pageshow", refresh);
        stop();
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

function useDiscovery(enabled = true) {
  const discovery = discoveryFor(window);
  const store = enabled && tvHost.kind !== "unsupported" ? discovery : inactive;
  return {
    ...useSyncExternalStore(store.subscribe, store.getSnapshot),
    refresh: discovery.refresh,
    getSnapshot: store.getSnapshot,
  };
}

export const HdmiDiscovery = { useDiscovery };
