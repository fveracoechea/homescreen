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
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
}

test.each([
  {
    name: "authentication",
    response: () => HttpResponse.json({ status_message: "secret-token" }, { status: 401 }),
  },
  {
    name: "missing resource",
    response: () => HttpResponse.json({ status_message: "secret-token" }, { status: 404 }),
  },
  {
    name: "rate limit",
    response: () => HttpResponse.json({ status_message: "secret-token" }, { status: 429 }),
  },
  {
    name: "server",
    response: () => HttpResponse.json({ status_message: "secret-token" }, { status: 503 }),
  },
  {
    name: "malformed error",
    response: () =>
      new HttpResponse("secret-token {broken", {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
  },
  { name: "network", response: () => HttpResponse.error() },
  {
    name: "malformed JSON",
    response: () =>
      new HttpResponse("secret-token {broken", { headers: { "content-type": "application/json" } }),
  },
  {
    name: "schema-invalid success",
    response: () => HttpResponse.json({ title: { unsafe: "secret-token" } }),
  },
])(
  "$name failure is local and explicit retry restores the selected title",
  async ({ response }) => {
    const browser = new Window();
    Object.assign(globalThis, { document: browser.document, window: browser });
    const root = document.createElement("div");
    document.body.append(root);
    let attempts = 0;
    const source = Movie.create({
      api: MediaApi.create({
        fetch: movieFetch([
          http.get("https://api.themoviedb.org/3/movie/11", () => {
            attempts++;
            return attempts === 1 ? response() : HttpResponse.json({ id: 11, title: "Star Wars" });
          }),
        ]),
      }),
    });
    try {
      await act(() =>
        render(
          <QueryClientProvider client={client}>
            <button type="button">Independent control</button>
            <Movie.UI.Details source={source} id={11} />
          </QueryClientProvider>,
          root,
        ),
      );
      await settle();
      expect(root.querySelector('[role="alert"]')?.textContent ?? "").toContain(
        "Movie details are unavailable",
      );
      expect(root.textContent).not.toContain("secret-token");
      expect(root.querySelector("button")?.disabled).toBe(false);
      expect(attempts).toBe(1);
      const retry = Array.from(root.querySelectorAll("button")).find(
        (button) => button.textContent === "Retry movie details",
      );
      expect(retry !== undefined).toBe(true);
      await act(() => retry?.click());
      await settle();
      expect(root.querySelector("h2")?.textContent).toBe("Star Wars");
      expect(root.querySelector('[role="alert"]') === null).toBe(true);
      expect(attempts).toBe(2);
    } finally {
      await act(() => render(null, root));
      client.clear();
      await browser.happyDOM.close();
    }
  },
);

test("a failed background refresh keeps saved content and explicit refresh recovers", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let attempts = 0;
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/11", async () => {
          attempts++;
          if (attempts === 2) {
            await ready;
            return HttpResponse.json({ status_message: "secret-token" }, { status: 503 });
          }
          return HttpResponse.json({
            id: 11,
            title: attempts === 1 ? "Star Wars" : "Recovered title",
          });
        }),
      ]),
    }),
  });
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <Movie.UI.Details source={source} id={11} />
        </QueryClientProvider>,
        root,
      ),
    );
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Star Wars");
    await act(() => root.querySelector<HTMLButtonElement>("button")?.click());
    await settle();
    expect(root.textContent).toContain("Refreshing movie details");
    expect(root.querySelector("h2")?.textContent).toBe("Star Wars");
    expect(root.querySelector<HTMLButtonElement>("button")?.disabled).toBe(true);
    release();
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Star Wars");
    expect(root.querySelector("output")?.textContent).toBe(
      "Movie refresh failed. Showing saved details.",
    );
    expect(root.textContent).not.toContain("secret-token");
    expect(root.querySelector('[role="alert"]') === null).toBe(true);
    expect(attempts).toBe(2);
    await act(() => root.querySelector<HTMLButtonElement>("button")?.click());
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Recovered title");
    expect(root.querySelector("output") === null).toBe(true);
    expect(attempts).toBe(3);
  } finally {
    release();
    await act(() => render(null, root));
    client.clear();
    await browser.happyDOM.close();
  }
});
