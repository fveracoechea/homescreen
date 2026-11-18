import { render } from "preact";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { Movie } from "../modules/movie/main";
import { MediaApi } from "../modules/media-api/main";
import { Button } from "../components/button";
import { movieFetch } from "./movie-http";

z.config({ jitless: true });
const policy = document.createElement("meta");
policy.httpEquiv = "Content-Security-Policy";
policy.content = "connect-src 'none'; worker-src 'none'";
document.head.append(policy);

const client = new QueryClient();
let deliver = () => {};
let gate: Promise<void> | undefined;
let fail = true;
function delayNext() {
  gate = new Promise<void>((resolve) => {
    deliver = resolve;
  });
}
delayNext();
const api = MediaApi.create({
  syntheticSession: {
    scope: "alice",
    accountObjectId: "mock-alice",
    accessToken: "synthetic-alice",
  },
  fetch: movieFetch([
    http.get(
      "https://api.themoviedb.org/4/account/:id/movie/favorites",
      async ({ params, request }) => {
        const pending = gate;
        gate = undefined;
        await pending;
        if (fail) {
          fail = false;
          return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 401 });
        }
        const page = Number(new URL(request.url).searchParams.get("page"));
        const account = params.id === "mock-alice" ? "Alice" : "Bob";
        return HttpResponse.json({
          page,
          total_pages: 3,
          results: page >= 3 ? [] : [{ id: page, title: `${account} page ${page}` }],
        });
      },
    ),
  ]),
});
const source = Movie.create({ api });

function FavoritesScenario() {
  return (
    <QueryClientProvider client={client}>
      <main class="min-h-screen space-y-6 bg-slate-950 p-8 text-slate-100">
        <h1 class="text-3xl font-semibold">Mock account favorites</h1>
        <p>Development-only synthetic session. No live requests or stored credentials.</p>
        <div class="flex flex-wrap gap-3">
          <Button id="deliver" onClick={() => deliver()}>
            Deliver mock response
          </Button>
          <Button id="delay" onClick={delayNext}>
            Delay next response
          </Button>
          <Button
            id="fail"
            onClick={() => {
              fail = true;
            }}
          >
            Fail next response
          </Button>
          <Button
            id="replace"
            onClick={() =>
              api.session.replace({
                scope: "bob",
                accountObjectId: "mock-bob",
                accessToken: "synthetic-bob",
              })
            }
          >
            Replace with Bob
          </Button>
          <Button id="logout" onClick={() => api.session.replace(null)}>
            Log out
          </Button>
        </div>
        <Movie.UI.Favorites source={source} />
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </main>
    </QueryClientProvider>
  );
}
const root = document.getElementById("app");
if (!root) throw new Error("Missing favorites scenario root");
render(<FavoritesScenario />, root);
