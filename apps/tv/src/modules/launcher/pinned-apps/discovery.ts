import { useSyncExternalStore } from "react";
import { watchTvApps, tvHost } from "../../../runtime";
import type { TvAdapter } from "../query-options/main";
import { Inventory, type InventoryState } from "./inventory";

const unsupported: InventoryState = { availability: "unsupported" };
const idle = { subscribe: () => () => {}, getSnapshot: () => unsupported };
const demo = { ...idle, getSnapshot: () => Inventory.preview };

function createDiscovery(browser: Window) {
  const { document } = browser;
  let snapshot: InventoryState = { availability: "loading" };
  const listeners = new Set<() => void>();
  let request: AbortController | undefined;

  function publish(next: InventoryState) {
    snapshot = next;
    for (const listener of listeners) listener();
  }

  function stop() {
    request?.abort();
    request = undefined;
  }

  function refresh() {
    stop();
    if (document.hidden) return;
    const controller = new AbortController();
    request = controller;
    watchTvApps({
      signal: controller.signal,
      onSnapshot(apps) {
        if (!controller.signal.aborted) publish({ availability: "available", apps });
      },
    }).catch(() => {
      if (controller.signal.aborted) return;
      publish(
        "apps" in snapshot
          ? { availability: "stale", apps: snapshot.apps }
          : { availability: "error" },
      );
    });
  }

  return {
    getSnapshot: () => snapshot,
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

const discoveries = new WeakMap<Window, ReturnType<typeof createDiscovery>>();

function discoveryFor(browser: Window) {
  let discovery = discoveries.get(browser);
  if (!discovery) {
    discovery = createDiscovery(browser);
    discoveries.set(browser, discovery);
  }
  return discovery;
}

export function useInventory(adapter: TvAdapter) {
  const store =
    adapter === tvHost && adapter.kind === "native"
      ? discoveryFor(window)
      : adapter.kind === "demo"
        ? demo
        : idle;
  return useSyncExternalStore<InventoryState>(store.subscribe, store.getSnapshot);
}
