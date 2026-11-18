import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Movie } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";

const client = new QueryClient();

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

test("favorites contain loading and failures, recover explicitly and remove signed-out content", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  let attempts = 0;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/account/:id/movie/favorites", async () => {
        await ready;
        attempts++;
        if (attempts === 1)
          return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 401 });
        return HttpResponse.json({ results: [{ id: 11, title: "Alice favorite" }] });
      }),
    ]),
  });
  const source = Movie.create({ api });
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <button type="button">Independent control</button>
          <Movie.UI.Favorites source={source} />
        </QueryClientProvider>,
        root,
      ),
    );
    await settle();
    expect(root.textContent).toContain("Loading favorite movies");
    release();
    await settle();
    await settle();
    expect(root.querySelector('[role="alert"]')?.textContent).toBe(
      "Favorite movies are unavailable",
    );
    expect(root.textContent).not.toContain("unsafe upstream");
    expect(attempts).toBe(1);
    const retry = Array.from(root.querySelectorAll("button")).find(
      (button) => button.textContent === "Retry favorite movies",
    );
    await act(() => retry?.click());
    await settle();
    await settle();
    expect(root.textContent).toContain("Alice favorite");
    expect(attempts).toBe(2);
    await act(() => api.session.replace(null));
    await settle();
    expect(root.textContent).not.toContain("Alice favorite");
    expect(root.textContent).toContain("No mock account is signed in");
    expect(root.querySelector("button")?.disabled).toBe(false);
  } finally {
    release();
    await act(() => render(null, root));
    source.dispose();
    client.clear();
    await browser.happyDOM.close();
  }
});

test("favorite pages show empty data locally and retain saved movies after a failed refresh", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let fail = false;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/account/:id/movie/favorites", ({ request }) => {
        if (fail) {
          fail = false;
          return HttpResponse.json({}, { status: 503 });
        }
        const page = Number(new URL(request.url).searchParams.get("page"));
        return HttpResponse.json({
          results:
            page === 3 ? [] : [{ title: `Page ${page} first` }, { title: `Page ${page} second` }],
        });
      }),
    ]),
  });
  const source = Movie.create({ api });
  async function click(name: string) {
    const control = Array.from(root.querySelectorAll("button")).find(
      (button) => button.textContent === name,
    );
    expect(control !== undefined).toBe(true);
    await act(() => control?.click());
    await settle();
    await settle();
  }
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <Movie.UI.Favorites source={source} />
        </QueryClientProvider>,
        root,
      ),
    );
    await settle();
    await settle();
    expect(root.textContent).toContain("Page 1 first, Page 1 second");
    expect(root.querySelector("button")?.disabled).toBe(true);
    fail = true;
    await click("Refresh favorite movies");
    expect(root.textContent).toContain("Favorites refresh failed. Showing saved movies.");
    expect(root.textContent).toContain("Page 1 first, Page 1 second");
    await click("Refresh favorite movies");
    expect(root.textContent).not.toContain("Favorites refresh failed.");
    await click("Next favorites page");
    expect(root.textContent).toContain("Page 2 first, Page 2 second");
    expect(root.querySelector("button")?.disabled).toBe(false);
    await click("Next favorites page");
    expect(root.textContent).toContain("No favorite movies on this page");
    await click("Previous favorites page");
    expect(root.textContent).toContain("Page 2 first, Page 2 second");
  } finally {
    await act(() => render(null, root));
    source.dispose();
    client.clear();
    await browser.happyDOM.close();
  }
});
