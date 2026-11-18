import { render } from "preact";
import { useState } from "preact/hooks";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { Router, Route, useLocation } from "preact-iso";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { Tv } from "../modules/tv/main";
import { MediaApi } from "../modules/media-api/main";
import { Launcher } from "../modules/launcher/main";
import { Navigation } from "../modules/navigation/main";
import { FileLocationProvider, routeHref } from "../lib/file-location";
import { Button } from "../components/button";
import { movieFetch } from "./movie-http";

z.config({ jitless: true });
const policy = document.createElement("meta");
policy.httpEquiv = "Content-Security-Policy";
policy.content = "connect-src 'none'; worker-src 'none'";
document.head.append(policy);
const client = new QueryClient();
const recovering = new URL(window.location.href).searchParams.get("route") === "/recovery";
let attempts = 0;
let deliver = () => {};
const ready = new Promise<void>((resolve) => {
  deliver = resolve;
});
const source = Tv.create({
  api: MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/tv/1399", async () => {
        await ready;
        attempts++;
        if (recovering && (attempts === 1 || attempts === 3))
          return HttpResponse.json(
            { status_message: "unsafe upstream payload" },
            { status: attempts === 1 ? 401 : 503 },
          );
        return HttpResponse.json({ id: 1399, name: "Game of Thrones" });
      }),
    ]),
  }),
});

function DeveloperTv() {
  const [delivered, setDelivered] = useState(false);
  const location = useLocation();
  return (
    <QueryClientProvider client={client}>
      <Navigation.UI.Scope path={location.path}>
        <main class="min-h-screen bg-slate-950 p-8 text-slate-100">
          <div class="mx-auto max-w-3xl space-y-6">
            <h1 class="text-3xl font-semibold">TV HTTP scenario</h1>
            <p>Deterministic mock data. No credentials or live requests.</p>
            {recovering && (
              <nav aria-label="Local scenario navigation" class="flex gap-4">
                <a href={routeHref("/recovery")} data-nav-id="tv-home" data-nav-row="routes">
                  TV scenario
                </a>
                <a href={routeHref("/local")} data-nav-id="tv-local" data-nav-row="routes">
                  Local page
                </a>
              </nav>
            )}
            <Button
              disabled={delivered}
              onClick={() => {
                deliver();
                setDelivered(true);
              }}
            >
              Deliver mock response
            </Button>
            <Tv.UI.Details source={source} id={1399} />
            {recovering && (
              <>
                <Router>
                  <Route path="/local" component={LocalPage} />
                  <Route default component={ScenarioPage} />
                </Router>
                <Launcher.UI.Favorites />
              </>
            )}
            <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
          </div>
        </main>
      </Navigation.UI.Scope>
    </QueryClientProvider>
  );
}

function LocalPage() {
  return <p>Local navigation remains usable.</p>;
}
function ScenarioPage() {
  return <p>TV recovery scenario. Local favorites do not depend on TV data.</p>;
}

const root = document.getElementById("app");
if (!root) throw new Error("Missing TV scenario root");
render(
  <FileLocationProvider>
    <DeveloperTv />
  </FileLocationProvider>,
  root,
);
