import { Route, Router, useLocation } from "preact-iso";
import { Button } from "./components/button";
import { HomeControl } from "./modules/home-control/main";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { routeHref } from "./lib/file-location";
import { useLayoutEffect } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import type { StatusScope } from "./modules/home-control/main";

function Overview() {
  const { route } = useLocation();
  return (
    <>
      <h1>Overview</h1>
      <p>App server status is available only through an isolated synthetic fixture.</p>
      <Button
        data-nav-id="settings-opener"
        data-nav-row="settings-opener"
        onClick={() => route("/settings")}
      >
        Open app server settings
      </Button>
      <Launcher.UI.Favorites />
    </>
  );
}

function NotFound() {
  return (
    <>
      <h1>Screen not found</h1>
      <p>Use Overview or App server settings to continue.</p>
    </>
  );
}

function documentIsVisible() {
  return document.visibilityState !== "hidden";
}

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function prefetchStatus(
  scope: StatusScope | undefined,
  url: string,
  visible = documentIsVisible(),
) {
  scope?.prefetch(url, visible).catch(() => {});
}

interface AppProps {
  statusScope?: StatusScope;
}

export function App(props: AppProps) {
  const { statusScope } = props;
  const { url, path } = useLocation();
  const visible = useSyncExternalStore(subscribeToVisibility, documentIsVisible);
  const prefetch = prefetchStatus.bind(null, statusScope);
  // Imperative Query prefetch covers initial/eager/search-only omissions without fetching during render.
  useLayoutEffect(
    function synchronizeStatusLocation() {
      prefetchStatus(statusScope, url, visible);
    },
    [statusScope, url, visible],
  );
  return (
    <Navigation.UI.Scope path={path} class="shell">
      <header>
        <span class="app-name">Homescreen</span>
        <nav aria-label="Screens">
          <a
            href={routeHref("/")}
            data-nav-id="overview"
            data-nav-row="shell"
            data-nav-shell=""
            data-nav-action="overview"
            data-nav-fallback="shell"
          >
            Overview
          </a>
          <a
            href={routeHref("/settings")}
            data-nav-id="settings"
            data-nav-row="shell"
            data-nav-shell=""
            data-nav-action="settings"
          >
            App server settings
          </a>
        </nav>
      </header>
      <main id="main">
        <Router onLoadStart={prefetch} onRouteChange={prefetch}>
          <Route path="/" component={Overview} />
          <Route path="/settings" component={HomeControl.UI.Settings} scope={statusScope} />
          <Route default component={NotFound} />
        </Router>
      </main>
      <footer>Desktop preview. TV integration is not available.</footer>
    </Navigation.UI.Scope>
  );
}
