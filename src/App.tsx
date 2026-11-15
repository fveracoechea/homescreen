import { Route, Router, useLocation } from "preact-iso";
import { Button } from "./components/button";
import { HomeControl } from "./modules/home-control/main";
import { routeHref } from "./lib/file-location";
import { useLayoutEffect } from "preact/hooks";
import type { StatusScope } from "./modules/home-control/main";

function Overview() {
  const { route } = useLocation();
  return (
    <>
      <h1>Overview</h1>
      <p>Companion status is available only through an isolated synthetic fixture.</p>
      <Button onClick={() => route("/settings")}>Open companion settings</Button>
    </>
  );
}

function NotFound() {
  return (
    <>
      <h1>Screen not found</h1>
      <p>Use Overview or Companion settings to continue.</p>
    </>
  );
}

export function App({ statusScope }: { statusScope?: StatusScope }) {
  const { url } = useLocation();
  useLayoutEffect(
    function synchronizeStatusLocation() {
      function update() {
        statusScope?.prefetch(url, document.visibilityState !== "hidden").catch(() => {});
      }
      update();
      document.addEventListener("visibilitychange", update);
      return () => {
        document.removeEventListener("visibilitychange", update);
      };
    },
    [statusScope, url],
  );
  useLayoutEffect(
    function cancelUnmountedScope() {
      return () => {
        statusScope?.cancel().catch(() => {});
      };
    },
    [statusScope],
  );
  function prefetch(url: string) {
    statusScope?.prefetch(url, document.visibilityState !== "hidden").catch(() => {});
  }
  return (
    <div class="shell">
      <header>
        <span class="app-name">Homescreen</span>
        <nav aria-label="Screens">
          <a href={routeHref("/")}>Overview</a>
          <a href={routeHref("/settings")}>Companion settings</a>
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
    </div>
  );
}
