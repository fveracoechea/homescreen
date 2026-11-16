import { render } from "preact";
import { useState } from "preact/hooks";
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
const ready = new Promise<void>((resolve) => {
  deliver = resolve;
});
const source = Movie.create({
  api: MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/movie/11", async () => {
        await ready;
        return HttpResponse.json({ id: 11, title: "Star Wars" });
      }),
    ]),
  }),
});

function DeveloperMovie() {
  const [delivered, setDelivered] = useState(false);
  return (
    <QueryClientProvider client={client}>
      <main class="min-h-screen bg-slate-950 p-8 text-slate-100">
        <div class="mx-auto max-w-3xl space-y-6">
          <h1 class="text-3xl font-semibold">Movie HTTP scenario</h1>
          <p>Deterministic mock data. No credentials or live requests.</p>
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
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        </div>
      </main>
    </QueryClientProvider>
  );
}

const root = document.getElementById("app");
if (!root) throw new Error("Missing movie scenario root");
render(<DeveloperMovie />, root);
