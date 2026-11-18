import { render } from "preact";
import { useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/preact-query";
import { Router, Route, useLocation } from "preact-iso";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { Account } from "../modules/account/main";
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
let deliver = () => {};
const ready = new Promise<void>((resolve) => {
  deliver = resolve;
});
let attempts = 0;
const source = Account.create({
  api: MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/:id", async ({ params }) => {
        await ready;
        attempts++;
        if (recovering && (attempts === 1 || attempts === 3))
          return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 503 });
        return HttpResponse.json({
          id: Number(params.id),
          username: params.id === "548" ? "Alice" : "Bob",
        });
      }),
      http.post("https://api.themoviedb.org/3/account/:id/favorite", () =>
        HttpResponse.json({ status_code: 1 }),
      ),
    ]),
  }),
});

function FavoriteAction() {
  const scope = useSyncExternalStore(source.session.subscribe, source.session.getSnapshot);
  return source.session.isSignedIn() ? <ScopedFavoriteAction key={scope} /> : null;
}

function ScopedFavoriteAction() {
  const mutation = useMutation(source.addFavorite({ media_type: "movie", media_id: 11 }));
  return (
    <div>
      <Button disabled={mutation.isPending} onClick={() => mutation.mutate({ favorite: true })}>
        Add mock favorite
      </Button>
      {mutation.isSuccess && <output>Mock favorite updated</output>}
      {mutation.isError && <p role="alert">Mock favorite could not be updated</p>}
    </div>
  );
}

function DeveloperAccount() {
  const [delivered, setDelivered] = useState(false);
  const location = useLocation();
  return (
    <QueryClientProvider client={client}>
      <Navigation.UI.Scope path={location.path}>
        <main class="min-h-screen bg-slate-950 p-8 text-slate-100">
          <div class="mx-auto max-w-3xl space-y-6">
            <h1 class="text-3xl font-semibold">Mock account HTTP scenario</h1>
            <p>Synthetic identities only. No login, credentials or live requests.</p>
            <nav aria-label="Local scenario navigation" class="flex gap-4">
              <a href={routeHref("/recovery")} data-nav-id="account-home" data-nav-row="routes">
                Account scenario
              </a>
              <a href={routeHref("/local")} data-nav-id="account-local" data-nav-row="routes">
                Local page
              </a>
            </nav>
            <Button
              disabled={delivered}
              onClick={() => {
                deliver();
                setDelivered(true);
              }}
            >
              Deliver mock response
            </Button>
            <div class="flex gap-4">
              <Button
                onClick={() =>
                  source.session.replace({
                    scope: "bob",
                    accountObjectId: "v4-bob",
                    accountId: 900,
                    accessToken: "synthetic-bob",
                  })
                }
              >
                Use mock Bob
              </Button>
              <Button onClick={() => source.session.replace(null)}>Sign out mock account</Button>
            </div>
            <Account.UI.Details source={source} />
            <FavoriteAction />
            <Router>
              <Route path="/local" component={LocalPage} />
              <Route default component={ScenarioPage} />
            </Router>
            <Launcher.UI.Favorites />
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
  return <p>Local favorites do not depend on account details.</p>;
}
const root = document.getElementById("app");
if (!root) throw new Error("Missing account scenario root");
render(
  <FileLocationProvider>
    <DeveloperAccount />
  </FileLocationProvider>,
  root,
);
