import { render } from "preact";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { useLocation } from "preact-iso";
import { App } from "../../App";
import { FileLocationProvider } from "../../lib/file-location";
import { HomeControl, type StatusScope } from "./main";

const client = new QueryClient();
const violations: string[] = [];
document.addEventListener("securitypolicyviolation", (event) =>
  violations.push(event.violatedDirective),
);
let scope: StatusScope | undefined;
const root = document.getElementById("app");
if (!root) throw new Error("Missing status fixture root");

function FixtureControls() {
  const { route } = useLocation();
  return (
    <aside>
      <button id="search-only" onClick={() => route("/settings?local=one")}>
        Change local search
      </button>
    </aside>
  );
}

function mount() {
  if (!root) throw new Error("Missing status fixture root");
  render(
    <QueryClientProvider client={client}>
      <FileLocationProvider>
        <App {...(scope ? { statusScope: scope } : {})} />
        <FixtureControls />
      </FileLocationProvider>
    </QueryClientProvider>,
    root,
  );
}

const fixture = {
  violations,
  configure(input: unknown) {
    scope?.dispose();
    scope = undefined;
    try {
      if (input !== undefined) scope = HomeControl.createScope(client, input);
    } finally {
      mount();
    }
  },
  async read(input: unknown, abortMs?: number) {
    const temporary = HomeControl.createScope(client, input);
    const controller = new AbortController();
    const timer = abortMs === undefined ? undefined : setTimeout(() => controller.abort(), abortMs);
    try {
      return await temporary.read(controller.signal);
    } catch (error) {
      return error instanceof Error ? error.message : "Unexpected fixture failure";
    } finally {
      clearTimeout(timer);
      temporary.dispose();
    }
  },
  async stale() {
    if (!scope) throw new Error("Missing fixture scope");
    await client.invalidateQueries({ queryKey: scope.options.queryKey, refetchType: "none" });
  },
  keys() {
    return client
      .getQueryCache()
      .getAll()
      .map((query) => query.queryKey);
  },
};

declare global {
  interface Window {
    homeControlFixture: typeof fixture;
  }
}
window.homeControlFixture = fixture;
mount();
