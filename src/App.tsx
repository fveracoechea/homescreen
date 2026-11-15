import { Route, Router, useLocation } from "preact-iso";
import { Button } from "./components/button";
import { HomeControl } from "./modules/home-control/main";
import { routeHref } from "./lib/file-location";

function Overview() {
  const { route } = useLocation();
  return (
    <>
      <h1>Overview</h1>
      <p>This desktop preview has no configured companion.</p>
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

export function App() {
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
        <Router>
          <Route path="/" component={Overview} />
          <Route path="/settings" component={HomeControl.UI.Settings} />
          <Route default component={NotFound} />
        </Router>
      </main>
      <footer>Desktop preview. TV integration is not available.</footer>
    </div>
  );
}
