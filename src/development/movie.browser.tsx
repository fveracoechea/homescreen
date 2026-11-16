import { render } from "preact";
import { useState } from "preact/hooks";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { Router, Route, useLocation } from "preact-iso";
import { Movie } from "../modules/movie/main";
import { MediaApi } from "../modules/media-api/main";
import { Button } from "../components/button";
import { movieFetch } from "./movie-http";
import { Launcher } from "../modules/launcher/main";
import { Navigation } from "../modules/navigation/main";
import { FileLocationProvider, routeHref } from "../lib/file-location";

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
const source = Movie.create({
  api: MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/movie/11", async () => {
        await ready;
        attempts++;
        if (recovering && (attempts === 1 || attempts === 3))
          return HttpResponse.json(
            { status_message: "unsafe upstream payload" },
            { status: attempts === 1 ? 401 : 503 },
          );
        return HttpResponse.json({ id: 11, title: "Star Wars" });
      }),
    ]),
  }),
});

function DeveloperMovie() {
  const [delivered, setDelivered] = useState(false);
  const location = useLocation();
  return (
    <QueryClientProvider client={client}>
      <Navigation.UI.Scope path={location.path}>
        <main class="min-h-screen bg-slate-950 p-8 text-slate-100">
          <div class="mx-auto max-w-3xl space-y-6">
            <h1 class="text-3xl font-semibold">Movie HTTP scenario</h1>
            <p>Deterministic mock data. No credentials or live requests.</p>
            {recovering && (
              <nav aria-label="Local scenario navigation" class="flex gap-4">
                <a href={routeHref("/recovery")} data-nav-id="movie-home" data-nav-row="routes">
                  Movie scenario
                </a>
                <a href={routeHref("/local")} data-nav-id="movie-local" data-nav-row="routes">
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
            <Movie.UI.Details source={source} id={11} />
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
  return <p>Movie recovery scenario. Local favorites do not depend on movie data.</p>;
}

const root = document.getElementById("app");
if (!root) throw new Error("Missing movie scenario root");
render(
  <FileLocationProvider>
    <DeveloperMovie />
  </FileLocationProvider>,
  root,
);
