import { h, type ComponentChildren } from "preact";
import { useLayoutEffect } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { LocationProvider } from "preact-iso";
import {
  canonicalizeEntry,
  interceptFileLinks,
  navigate,
  readLocation,
  subscribeToHistory,
} from "./file-history";

interface FileLocationProviderProps {
  children?: ComponentChildren;
}

export function FileLocationProvider(props: FileLocationProviderProps) {
  const { children } = props;
  const url = useSyncExternalStore(subscribeToHistory, readLocation);
  useLayoutEffect(interceptFileLinks, []);
  useLayoutEffect(canonicalizeEntry, []);
  const parsed = new URL(url, "https://homescreen.invalid");
  const value = {
    url,
    path: parsed.pathname,
    query: Object.fromEntries(parsed.searchParams),
    route: navigate,
    back: () => window.history.back(),
    forward: () => window.history.forward(),
  };
  return h(LocationProvider.ctx.Provider, { value }, children);
}
