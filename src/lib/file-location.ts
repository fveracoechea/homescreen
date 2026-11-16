import { h, type ComponentChildren } from "preact";
import { useLayoutEffect } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { LocationProvider } from "preact-iso";

// Stryker disable next-line StringLiteral: The browser ignores History's legacy title argument; state and URL remain tested.
const legacyHistoryTitle = "";

function logicalUrl(raw: string): string {
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/invalid";
  try {
    const url = new URL(raw, "https://homescreen.invalid");
    if (url.origin !== "https://homescreen.invalid" || url.hash) return "/invalid";
    decodeURIComponent(url.pathname);
    decodeURIComponent(url.search);
    return (url.pathname.replace(/\/+$/g, "") || "/") + url.search;
  } catch {
    return "/invalid";
  }
}

function readLocation(): string {
  const routes = new URL(window.location.href).searchParams.getAll("route");
  return routes.length > 1 ? "/invalid" : logicalUrl(routes[0] || "/");
}

export function routeHref(url: string): string {
  const entry = new URL(window.location.href);
  entry.search = "";
  entry.hash = "";
  const logical = logicalUrl(url);
  if (logical !== "/") entry.searchParams.set("route", logical);
  return entry.href;
}

function browserOwnsClick(event: MouseEvent): boolean {
  return (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  );
}

function clickedRoute(event: MouseEvent): string | undefined {
  if (browserOwnsClick(event)) return;
  const anchor = event
    .composedPath()
    .find((node): node is HTMLAnchorElement => node instanceof window.HTMLAnchorElement);
  if (!anchor || anchor.hasAttribute("download") || !/^(_self)?$/i.test(anchor.target)) return;
  const destination = new URL(anchor.href);
  const entry = new URL(window.location.href);
  if (
    destination.protocol !== entry.protocol ||
    destination.host !== entry.host ||
    destination.pathname !== entry.pathname ||
    destination.hash ||
    (destination.search && !destination.searchParams.has("route"))
  )
    return;
  const routes = destination.searchParams.getAll("route");
  return routes.length > 1 ? "/invalid" : routes[0] || "/";
}

function route(next: string, replace = false) {
  const destination = routeHref(next);
  if (!replace && destination === window.location.href) return;
  const method = replace ? "replaceState" : "pushState";
  window.history[method](window.history.state, legacyHistoryTitle, destination);
  window.dispatchEvent(new window.Event("homescreen:route"));
}

function click(event: MouseEvent) {
  const next = clickedRoute(event);
  if (next === undefined) return;
  event.preventDefault();
  route(next);
}

function subscribeToHistory(notify: () => void) {
  window.addEventListener("popstate", notify);
  window.addEventListener("homescreen:route", notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener("homescreen:route", notify);
  };
}

// Only URL transport changes. The unmodified preact-iso Router owns all matching.
export function FileLocationProvider({ children }: { children?: ComponentChildren }) {
  const url = useSyncExternalStore(subscribeToHistory, readLocation);
  useLayoutEffect(function interceptCommittedFileLinks() {
    window.addEventListener("click", click);
    return () => window.removeEventListener("click", click);
  }, []);
  useLayoutEffect(function canonicalizeEntryUrl() {
    window.history.replaceState(
      window.history.state,
      legacyHistoryTitle,
      routeHref(readLocation()) + window.location.hash,
    );
  }, []);
  const parsed = new URL(url, "https://homescreen.invalid");
  const value = {
    url,
    path: parsed.pathname,
    query: Object.fromEntries(parsed.searchParams),
    route,
    back: () => window.history.back(),
    forward: () => window.history.forward(),
  };
  return h(LocationProvider.ctx.Provider, { value }, children);
}
