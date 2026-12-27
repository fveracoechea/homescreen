import { useEffect, useSyncExternalStore } from "react";
import { watchTvApps, tvHost } from "../../../runtime";
import type { TvAdapter } from "../query-options/main";
import { TvHostError } from "../../tv-host/main";
import { Inventory, type InventoryFailure, type InventoryState } from "./inventory";

const unsupported: InventoryState = { availability: "unsupported" };
const idle = { subscribe: () => () => {}, getSnapshot: () => unsupported };
const demo = { ...idle, getSnapshot: () => Inventory.preview };

function failureFor(error: unknown): InventoryFailure {
  if (!(error instanceof TvHostError)) return "error";
  const { reason } = error;
  if (reason === "RequestDenied" || reason === "SecurityRestricted") return "denied";
  if (reason === "HomeChooserMissing") return "unconfigured";
  if (reason === "HomeChooserApiUnsupported") return "unsupported";
  if (reason === "TimedOut") return "timeout";
  return "error";
}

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
    publish(
      "installedIds" in snapshot
        ? { ...snapshot, availability: "refreshing" }
        : { availability: "loading" },
    );
  }

  function refresh() {
    stop();
    if (document.hidden) return;
    const controller = new AbortController();
    request = controller;
    watchTvApps({
      signal: controller.signal,
      onSnapshot({ apps, installedIds, shortcutsKnown }) {
        if (!controller.signal.aborted)
          publish({ availability: shortcutsKnown ? "available" : "limited", apps, installedIds });
      },
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      const failure = failureFor(error);
      publish(
        "installedIds" in snapshot
          ? { ...snapshot, availability: "stale", failure }
          : { availability: failure },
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
  const store = inventoryFor(adapter);
  return useSyncExternalStore<InventoryState>(store.subscribe, store.getSnapshot);
}

export function inventoryFor(adapter: TvAdapter) {
  if (adapter === tvHost && adapter.kind === "native") return discoveryFor(window);
  return adapter.kind === "demo" ? demo : idle;
}

export function AppInventory() {
  const store = inventoryFor(tvHost);
  useEffect(
    function watchAppInventory() {
      return store.subscribe(() => {});
    },
    [store],
  );
  return null;
}
