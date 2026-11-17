import { render } from "preact";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { Lists } from "../modules/lists/main";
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
let failRead = true;
let writeMode = "success";
const added = new Set<string>();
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
    http.get("https://api.themoviedb.org/4/list/7", async ({ request }) => {
      const pending = gate;
      gate = undefined;
      await pending;
      if (failRead) {
        failRead = false;
        return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 401 });
      }
      const account =
        request.headers.get("authorization") === "Bearer synthetic-alice" ? "Alice" : "Bob";
      const page = Number(new URL(request.url).searchParams.get("page"));
      return HttpResponse.json({
        id: 7,
        page,
        results:
          page >= 3
            ? []
            : [
                { title: `${account} list page ${page}` },
                ...(added.has(account) ? [{ title: `${account} added movie` }] : []),
              ],
      });
    }),
    http.post("https://api.themoviedb.org/4/list/7/items", async ({ request }) => {
      const pending = gate;
      gate = undefined;
      await pending;
      const mode = writeMode;
      writeMode = "success";
      if (mode === "reject")
        return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 403 });
      if (mode === "malformed") return HttpResponse.json({ success: "yes" });
      const body: unknown = await request.json();
      const parsed = z
        .strictObject({
          items: z.array(
            z.strictObject({ media_id: z.literal(11), media_type: z.literal("movie") }),
          ),
        })
        .parse(body);
      const account =
        request.headers.get("authorization") === "Bearer synthetic-alice" ? "Alice" : "Bob";
      added.add(account);
      return HttpResponse.json({
        success: true,
        results: parsed.items.map((item) => ({ ...item, success: true })),
      });
    }),
  ]),
});
const source = Lists.create({ api });
function ListsScenario() {
  return (
    <QueryClientProvider client={client}>
      <main class="min-h-screen space-y-6 bg-slate-950 p-8 text-slate-100">
        <h1 class="text-3xl font-semibold">Mock list read and edit</h1>
        <p>Development-only synthetic session. No live requests or stored credentials.</p>
        <div class="flex flex-wrap gap-3">
          <Button id="deliver" onClick={() => deliver()}>
            Deliver mock response
          </Button>
          <Button id="delay" onClick={delayNext}>
            Delay next response
          </Button>
          <Button
            id="fail-read"
            onClick={() => {
              failRead = true;
            }}
          >
            Fail next read
          </Button>
          <Button
            id="reject-write"
            onClick={() => {
              writeMode = "reject";
            }}
          >
            Reject next write
          </Button>
          <Button
            id="malformed-write"
            onClick={() => {
              writeMode = "malformed";
            }}
          >
            Malformed next write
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
        <Lists.UI.Editor source={source} id={7} />
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </main>
    </QueryClientProvider>
  );
}
const root = document.getElementById("app");
if (!root) throw new Error("Missing list scenario root");
render(<ListsScenario />, root);
