import { render, type ComponentChildren } from "preact";
import { Suspense } from "preact/compat";
import { useErrorBoundary, useState } from "preact/hooks";
import {
  QueryClient,
  QueryClientProvider,
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/preact-query";
import { Router, Route, useLocation } from "preact-iso";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { Movie } from "../modules/movie/main";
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
let searches = 0;
const source = Movie.create({
  api: MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/discover/movie", async () => {
        await ready;
        return HttpResponse.json({
          results: [{ id: 11, title: "Star Wars", genre_ids: [12, 878] }],
        });
      }),
      http.get("https://api.themoviedb.org/3/search/movie", async () => {
        await ready;
        searches++;
        if (searches === 1 || searches === 3)
          return HttpResponse.json({ status_message: "unsafe upstream payload" }, { status: 503 });
        return HttpResponse.json({
          results: [{ id: 550, title: "Fight Club", poster_path: null }],
        });
      }),
    ]),
  }),
});

interface ResultsProps {
  name: string;
  titles: string[];
  refreshing: boolean;
  failed: boolean;
  refresh: () => void;
}
function Results(props: ResultsProps) {
  const { name, titles, refreshing, failed, refresh } = props;
  return (
    <div aria-busy={refreshing} class="space-y-3 leading-6">
      <p class="mb-0">{titles.join(", ") || "No movies"}</p>
      {refreshing && <output>Refreshing {name.toLowerCase()}</output>}
      {failed && <output>{name} refresh failed. Showing saved results.</output>}
      <Button class="flex" disabled={refreshing} onClick={refresh}>
        Refresh {name.toLowerCase()}
      </Button>
    </div>
  );
}
function Discovery() {
  const result = useSuspenseQuery(source.$.discover({ select: Movie.selectors.catalogTitles }));
  return (
    <Results
      name="Discovery"
      titles={result.data}
      refreshing={result.isFetching}
      failed={result.isRefetchError}
      refresh={() => {
        result.refetch().catch(() => {});
      }}
    />
  );
}
function Search() {
  const result = useSuspenseQuery(
    source.$.search({ query: "fight club", select: Movie.selectors.catalogTitles }),
  );
  return (
    <Results
      name="Search"
      titles={result.data}
      refreshing={result.isFetching}
      failed={result.isRefetchError}
      refresh={() => {
        result.refetch().catch(() => {});
      }}
    />
  );
}
interface SectionProps {
  name: string;
  children: ComponentChildren;
}
function Skeleton(props: Pick<SectionProps, "name">) {
  const { name } = props;
  return (
    <output aria-busy="true" class="block">
      <span class="sr-only">Loading {name.toLowerCase()}</span>
      <div aria-hidden="true" class="space-y-3">
        <div class="h-6 w-64 rounded bg-slate-700" />
        <div class="h-[var(--control-size)] w-40 rounded bg-slate-700" />
      </div>
    </output>
  );
}
function Recoverable(props: SectionProps) {
  const { name, children } = props;
  const boundary = useQueryErrorResetBoundary();
  const errors = useErrorBoundary();
  if (errors[0])
    return (
      <div class="space-y-3">
        <p role="alert">{name} is unavailable</p>
        <Button
          onClick={() => {
            boundary.reset();
            errors[1]();
          }}
        >
          Retry {name.toLowerCase()}
        </Button>
      </div>
    );
  return <Suspense fallback={<Skeleton name={name} />}>{children}</Suspense>;
}
function Section(props: SectionProps) {
  const { name, children } = props;
  return (
    <section aria-label={name} class="rounded border p-6">
      <h2 class="text-xl">{name}</h2>
      <QueryErrorResetBoundary>
        <Recoverable name={name}>{children}</Recoverable>
      </QueryErrorResetBoundary>
    </section>
  );
}
function LocalPage() {
  return <p>Local navigation remains usable.</p>;
}
function ScenarioPage() {
  return <p>Local favorites do not depend on catalog data.</p>;
}
function DeveloperCatalog() {
  const [delivered, setDelivered] = useState(false);
  const location = useLocation();
  return (
    <QueryClientProvider client={client}>
      <Navigation.UI.Scope path={location.path}>
        <main class="min-h-screen bg-slate-950 p-8 text-slate-100">
          <div class="mx-auto max-w-3xl space-y-6">
            <h1 class="text-3xl font-semibold">Movie catalog HTTP scenario</h1>
            <p>Deterministic mock data. No credentials or live requests.</p>
            <nav aria-label="Local scenario navigation" class="flex gap-4">
              <a href={routeHref("/")} data-nav-id="catalog-home" data-nav-row="routes">
                Catalog scenario
              </a>
              <a href={routeHref("/local")} data-nav-id="catalog-local" data-nav-row="routes">
                Local page
              </a>
            </nav>
            <Button
              id="deliver"
              disabled={delivered}
              onClick={() => {
                deliver();
                setDelivered(true);
              }}
            >
              Deliver mock response
            </Button>
            <Section name="Discovery">
              <Discovery />
            </Section>
            <Section name="Search">
              <Search />
            </Section>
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
const root = document.getElementById("app");
if (!root) throw new Error("Missing movie catalog root");
render(
  <FileLocationProvider>
    <DeveloperCatalog />
  </FileLocationProvider>,
  root,
);
