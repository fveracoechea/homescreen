import { useCallback, useSyncExternalStore } from "react";
import { readTvAppIcons } from "../../../runtime";
import type { IconRequest } from "../../tv-host/main";

interface Subscription {
  request: IconRequest;
  listeners: Set<() => void>;
  icon: string | null | undefined;
}

const active = new Map<string, Subscription>();
let loading = false;

function schedule() {
  if (loading) return;
  loading = true;
  queueMicrotask(load);
}

function load() {
  const pending = [...active.values()].filter(({ icon }) => icon === undefined);
  if (pending.length === 0) {
    loading = false;
    return;
  }
  function publish(icons: ReadonlyMap<string, string | null>) {
    for (const entry of pending) {
      entry.icon = icons.get(entry.request.key) ?? null;
      for (const listener of entry.listeners) listener();
    }
  }

  readTvAppIcons(pending.map(({ request }) => request))
    .then(publish, () => publish(new Map()))
    .finally(load);
}

export function useAppIcon(request: IconRequest | undefined) {
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!request) return () => {};
      const entry = active.get(request.key) ?? { request, listeners: new Set(), icon: undefined };
      active.set(request.key, entry);
      entry.listeners.add(listener);
      schedule();
      return () => {
        entry.listeners.delete(listener);
        if (entry.listeners.size === 0) active.delete(request.key);
      };
    },
    [request],
  );
  return useSyncExternalStore(subscribe, () => request && active.get(request.key)?.icon);
}
