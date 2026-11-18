import { render } from "preact";
import { useErrorBoundary, useState } from "preact/hooks";
import { Suspense, useSyncExternalStore } from "preact/compat";
import {
  QueryClient,
  QueryClientProvider,
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQueries,
  useMutation,
} from "@tanstack/preact-query";
import { Router, Route, useLocation } from "preact-iso";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { Account } from "../modules/account/main";
import { Lists } from "../modules/lists/main";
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
let deliver = () => {};
const ready = new Promise<void>((resolve) => {
  deliver = resolve;
});
let reads = 0;
let updates = 0;
let clears = 0;
let updated = false;
let cleared = false;
const api = MediaApi.create({
  syntheticSession: {
    scope: "alice",
    accountObjectId: "v4-alice",
    accountId: 548,
    accessToken: "synthetic-alice",
  },
  fetch: movieFetch([
    http.get(
      "https://api.themoviedb.org/4/account/:id/movie/recommendations",
      async ({ params }) => {
        await ready;
        reads++;
        if (reads === 1 || reads === 3)
          return HttpResponse.json(
            { status_message: "unsafe upstream synthetic-alice" },
            { status: 503 },
          );
        return HttpResponse.json({
          results: [
            { title: params.id === "v4-alice" ? "Alice recommendation" : "Bob recommendation" },
          ],
        });
      },
    ),
    http.get("https://api.themoviedb.org/4/list/7", async ({ request }) => {
      await ready;
      const bob = request.headers.get("authorization") === "Bearer synthetic-bob";
      return HttpResponse.json({
        name: bob ? "Bob list" : updated ? "Comment saved" : "Saved list",
        results: cleared ? [] : [{ id: 11, title: "Saved movie" }],
      });
    }),
    http.put("https://api.themoviedb.org/4/list/7/items", () => {
      updates++;
      const success = updates > 1;
      updated = success;
      return HttpResponse.json({
        success: true,
        results: [{ media_type: "movie", media_id: 11, success }],
      });
    }),
    http.get("https://api.themoviedb.org/4/list/7/clear", () => {
      clears++;
      if (clears === 1)
        return HttpResponse.json({ status_message: "unsafe destructive failure" }, { status: 503 });
      cleared = true;
      return HttpResponse.json({ success: true, id: 7, items_deleted: 1 });
    }),
  ]),
});
const account = Account.create({ api });
const lists = Lists.create({ api });

function RemoteContent() {
  const [recommendations, list] = useSuspenseQueries({
    queries: [account.$.recommendations({}), lists.$.details({ id: 7 })],
  });
  return (
    <div class="space-y-6">
      <section aria-label="Personalized recommendations" aria-busy={recommendations.isFetching}>
        <h2 class="mb-4 text-2xl font-semibold">{recommendations.data.results?.[0]?.title}</h2>
        {recommendations.isRefetchError && (
          <output>Recommendation refresh failed. Showing saved data.</output>
        )}
        <Button
          disabled={recommendations.isFetching}
          onClick={() => {
            recommendations.refetch().catch(() => {});
          }}
        >
          Refresh recommendations
        </Button>
      </section>
      <section aria-label="Explicit list actions" aria-busy={list.isFetching}>
        <h2 class="mb-4 text-2xl font-semibold">{list.data.name}</h2>
        <p>{list.data.results?.length === 0 ? "List is empty" : list.data.results?.[0]?.title}</p>
        <ListActions />
        {list.isRefetchError && <output>List refresh failed. Showing saved data.</output>}
      </section>
    </div>
  );
}
function ListActions() {
  const update = useMutation(lists.updateItems({ id: 7 }));
  const clear = useMutation(lists.clear({ id: 7 }));
  return (
    <div>
      <div class="my-4 flex gap-4">
        <Button
          disabled={update.isPending || clear.isPending}
          onClick={() =>
            update.mutate({ items: [{ media_type: "movie", media_id: 11, comment: "Loved it" }] })
          }
        >
          Update mock comment
        </Button>
        <Button disabled={clear.isPending || update.isPending} onClick={() => clear.mutate()}>
          Clear mock list
        </Button>
      </div>
      {update.isSuccess && <output>Mock comment updated</output>}
      {update.isError && <p role="alert">List update was not confirmed. Saved data remains.</p>}
      {clear.isSuccess && <output>Mock list cleared</output>}
      {clear.isError && <p role="alert">List clear failed. Saved data remains.</p>}
    </div>
  );
}
function RecoverableContent() {
  const boundary = useQueryErrorResetBoundary();
  const errors = useErrorBoundary();
  if (errors[0])
    return (
      <div>
        <p role="alert">Personalized data is unavailable</p>
        <Button
          onClick={() => {
            boundary.reset();
            errors[1]();
          }}
        >
          Retry personalized data
        </Button>
      </div>
    );
  return (
    <Suspense
      fallback={
        <div aria-busy="true">
          <span class="sr-only">Loading personalized data</span>
          <div aria-hidden="true" class="space-y-6">
            <div>
              <div class="mb-4 h-8 w-64 rounded bg-slate-700" />
              <div class="h-[var(--control-size)] w-56 rounded bg-slate-700" />
            </div>
            <div>
              <div class="mb-4 h-8 w-48 rounded bg-slate-700" />
              <p class="w-40 rounded bg-slate-700">&nbsp;</p>
              <div>
                <div class="my-4 flex gap-4">
                  <div class="h-[var(--control-size)] w-56 rounded bg-slate-700" />
                  <div class="h-[var(--control-size)] w-40 rounded bg-slate-700" />
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    >
      <RemoteContent />
    </Suspense>
  );
}
function SessionContent() {
  const scope = useSyncExternalStore(account.session.subscribe, account.session.getSnapshot);
  return (
    <section aria-label="Mock personalized data" class="rounded border p-6">
      {account.session.isSignedIn() ? (
        <QueryErrorResetBoundary key={scope}>
          <RecoverableContent />
        </QueryErrorResetBoundary>
      ) : (
        <p>No mock account is signed in</p>
      )}
    </section>
  );
}
function DeveloperV4() {
  const [delivered, setDelivered] = useState(false);
  const location = useLocation();
  return (
    <QueryClientProvider client={client}>
      <Navigation.UI.Scope path={location.path}>
        <main class="min-h-screen bg-slate-950 p-8 text-slate-100">
          <div class="mx-auto max-w-3xl space-y-6">
            <h1 class="text-3xl font-semibold">Mock v4 account and lists</h1>
            <p>Synthetic fixtures only. No login or live destructive requests.</p>
            <nav aria-label="Local scenario navigation" class="flex gap-4">
              <a href={routeHref("/")} data-nav-id="v4-home" data-nav-row="routes">
                V4 scenario
              </a>
              <a href={routeHref("/local")} data-nav-id="v4-local" data-nav-row="routes">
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
                  account.session.replace({
                    scope: "bob",
                    accountObjectId: "v4-bob",
                    accountId: 900,
                    accessToken: "synthetic-bob",
                  })
                }
              >
                Use mock Bob
              </Button>
              <Button onClick={() => account.session.replace(null)}>Sign out mock account</Button>
            </div>
            <SessionContent />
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
  return <p>Local shortcuts do not depend on personalized data.</p>;
}
const root = document.getElementById("app");
if (!root) throw new Error("Missing v4 scenario root");
render(
  <FileLocationProvider>
    <DeveloperV4 />
  </FileLocationProvider>,
  root,
);
