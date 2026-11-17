import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Account } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";
const client = new QueryClient();

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
}

test("account details suspend locally, recover and retain saved content until session replacement", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  const ready = Promise.withResolvers<void>();
  let attempts = 0;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/:id", async ({ params }) => {
        await ready.promise;
        attempts++;
        if (attempts === 1 || attempts === 3)
          return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 503 });
        return HttpResponse.json({ username: params.id === "548" ? "Alice" : "Bob" });
      }),
    ]),
  });
  const source = Account.create({ api });
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <button type="button">Independent launcher</button>
          <Account.UI.Details source={source} />
        </QueryClientProvider>,
        root,
      ),
    );
    await settle();
    expect(root.textContent).toContain("Loading account details");
    expect(root.querySelector("button")?.disabled).toBe(false);
    ready.resolve();
    await settle();
    expect(root.querySelector('[role="alert"]')?.textContent).toBe(
      "Account details are unavailable",
    );
    expect(root.textContent).not.toContain("unsafe upstream");
    await act(() => root.querySelector<HTMLButtonElement>("section button")?.click());
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Alice");
    await act(() => root.querySelector<HTMLButtonElement>("section button")?.click());
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Alice");
    expect(root.textContent).toContain("Account refresh failed. Showing saved details.");
    await act(() =>
      api.session.replace({
        scope: "bob",
        accountObjectId: "v4-bob",
        accountId: 900,
        accessToken: "synthetic-bob",
      }),
    );
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Bob");
    expect(root.textContent).not.toContain("Alice");
    await act(() => api.session.replace(null));
    await settle();
    expect(root.textContent).toContain("No mock account is signed in");
    expect(root.textContent).not.toContain("Bob");
  } finally {
    ready.resolve();
    await act(() => render(null, root));
    source.dispose();
    client.clear();
    await browser.happyDOM.close();
  }
});
