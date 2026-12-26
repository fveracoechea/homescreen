import { createBrowserHistory, parseHref, type ParsedHistoryState } from "@tanstack/history";

const legacyHistoryTitle = "";
const logicalOrigin = "https://homescreen.invalid";

function logicalUrl(raw: string): string {
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/invalid";
  try {
    const url = new URL(raw, logicalOrigin);
    if (url.origin !== logicalOrigin || url.hash) return "/invalid";
    decodeURIComponent(url.pathname);
    decodeURIComponent(url.search);
    return (url.pathname.replace(/\/+$/g, "") || "/") + url.search;
  } catch {
    return "/invalid";
  }
}

function routeParameter(entry: URL): string {
  const routes = entry.searchParams.getAll("route");
  return routes.length > 1 ? "/invalid" : routes[0] || "/";
}

export function readLocation(): string {
  return logicalUrl(routeParameter(new URL(window.location.href)));
}

export function routeHref(url: string): string {
  const entry = new URL(window.location.href);
  entry.search = "";
  entry.hash = "";
  const logical = logicalUrl(url);
  if (logical !== "/") entry.searchParams.set("route", logical);
  return entry.href;
}

export function canonicalizeEntry() {
  window.history.replaceState(
    window.history.state,
    legacyHistoryTitle,
    routeHref(readLocation()) + window.location.hash,
  );
}

function routerState(value: unknown): ParsedHistoryState | undefined {
  if (
    value &&
    typeof value === "object" &&
    "__TSR_index" in value &&
    typeof value.__TSR_index === "number"
  ) {
    return { ...value, __TSR_index: value.__TSR_index };
  }
}

export function createFileHistory() {
  canonicalizeEntry();
  const history = createBrowserHistory({
    window,
    parseLocation: () => parseHref(readLocation(), routerState(window.history.state)),
    createHref: routeHref,
  });
  const stopIntercepting = interceptFileLinks((next) => {
    if (next !== history.location.href) history.push(next);
  });
  const destroy = history.destroy;
  history.destroy = () => {
    stopIntercepting();
    destroy();
  };
  return history;
}

export function browserOwnsClick(event: MouseEvent): boolean {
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
  return routeParameter(destination);
}

function interceptFileLinks(navigate: (path: string) => void) {
  function click(event: MouseEvent) {
    const next = clickedRoute(event);
    if (next === undefined) return;
    event.preventDefault();
    navigate(logicalUrl(next));
  }

  const browser = window;
  browser.addEventListener("click", click);
  return () => browser.removeEventListener("click", click);
}
