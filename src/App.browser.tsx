import { render } from "preact";
import { useState } from "preact/hooks";
import { Route, Router, lazy, useLocation } from "preact-iso";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/preact-query";
import { createFetch, createSchema } from "@better-fetch/fetch";
import { z } from "zod";
import { FileLocationProvider, routeHref } from "./lib/file-location";

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const schema = createSchema({
  "/compatibility": { output: z.object({ status: z.literal("synthetic") }) },
});
const http = createFetch({ schema });
let release: (() => void) | undefined;
const Slow = lazy(
  () =>
    new Promise<{ default: typeof Resolved }>((resolve) => {
      release = () => resolve({ default: Resolved });
    }),
);
function Resolved() {
  return <h2>Resolved test route</h2>;
}
function Ready() {
  return <h2>Ready test route</h2>;
}
function record(kind: string, url: string) {
  document.getElementById("callbacks")?.append(`${kind}:${url};`);
}

function Compatibility() {
  const [renders, setRenders] = useState(0);
  const current = useQueryClient();
  const read = useQuery({
    queryKey: ["desktop-compatibility"],
    queryFn: () =>
      Promise.resolve(schema.schema["/compatibility"].output.parse({ status: "synthetic" })),
  });
  return (
    <aside>
      <output id="query">{read.data?.status}</output>
      <output id="stable">
        {String(current === client)}:{renders}
      </output>
      <output id="fetch-schema">{typeof http}</output>
      <button onClick={() => setRenders(renders + 1)}>Render again</button>
    </aside>
  );
}

function Fixture() {
  const { route, url } = useLocation();
  return (
    <main>
      <h1>Router compatibility</h1>
      <a href={routeHref("/slow")}>Suspend test route</a>
      <a id="ready" href={routeHref("/ready")}>
        Synchronous test route
      </a>
      <button onClick={() => release?.()}>Resolve test route</button>
      <button onClick={() => route("/ready?search=only")}>Search only</button>
      <output id="callbacks" />
      <output id="location">{url}</output>
      <Router
        onLoadStart={(url) => record("start", url)}
        onRouteChange={(url) => record("change", url)}
      >
        <Route path="/" component={Ready} />
        <Route path="/ready" component={Ready} />
        <Route path="/slow" component={Slow} />
      </Router>
      <Compatibility />
    </main>
  );
}

const root = document.getElementById("app");
if (!root) throw new Error("Missing browser fixture root");
render(
  <QueryClientProvider client={client}>
    <FileLocationProvider>
      <Fixture />
    </FileLocationProvider>
  </QueryClientProvider>,
  root,
);
