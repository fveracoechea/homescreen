import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Tv } from "../main";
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
    response: () => HttpResponse.json({ status_message: "unsafe-token" }, { status: 401 }),
  },
  {
    name: "missing resource",
    response: () => HttpResponse.json({ status_message: "unsafe-token" }, { status: 404 }),
  },
  {
    name: "rate limit",
    response: () => HttpResponse.json({ status_message: "unsafe-token" }, { status: 429 }),
  },
  {
    name: "server",
    response: () => HttpResponse.json({ status_message: "unsafe-token" }, { status: 503 }),
  },
  {
    name: "malformed error",
    response: () =>
      new HttpResponse("unsafe-token {broken", {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
  },
  { name: "network", response: () => HttpResponse.error() },
  {
    name: "malformed JSON",
    response: () =>
      new HttpResponse("unsafe-token {broken", { headers: { "content-type": "application/json" } }),
  },
  {
    name: "invalid schema",
    response: () => HttpResponse.json({ name: { unsafe: "unsafe-token" } }),
  },
])("$name failure remains local and explicit retry recovers TV details", async ({ response }) => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let attempts = 0;
  const source = Tv.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/tv/1399", () =>
          ++attempts === 1 ? response() : HttpResponse.json({ name: "Game of Thrones" }),
        ),
      ]),
    }),
  });
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <button type="button">Independent launcher</button>
          <Tv.UI.Details source={source} id={1399} />
        </QueryClientProvider>,
        root,
      ),
    );
    await settle();
    expect(root.querySelector('[role="alert"]')?.textContent).toBe("TV details are unavailable");
    expect(root.textContent).not.toContain("unsafe-token");
    expect(root.querySelector("button")?.disabled).toBe(false);
    expect(attempts).toBe(1);
    await act(() => root.querySelector<HTMLButtonElement>("section button")?.click());
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Game of Thrones");
    expect(root.querySelector('[role="alert"]') === null).toBe(true);
    expect(attempts).toBe(2);
  } finally {
    await act(() => render(null, root));
    client.clear();
    await browser.happyDOM.close();
  }
});

test("a background failure retains saved TV details and an explicit refresh recovers", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let attempts = 0;
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const source = Tv.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/tv/1399", async () => {
          attempts++;
          if (attempts === 2) {
            await ready;
            return HttpResponse.json({ status_message: "unsafe-token" }, { status: 503 });
          }
          return HttpResponse.json({
            name: attempts === 1 ? "Game of Thrones" : "Recovered series",
          });
        }),
      ]),
    }),
  });
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <Tv.UI.Details source={source} id={1399} />
        </QueryClientProvider>,
        root,
      ),
    );
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Game of Thrones");
    await act(() => root.querySelector<HTMLButtonElement>("button")?.click());
    await settle();
    expect(root.textContent).toContain("Refreshing TV details");
    expect(root.querySelector("button")?.disabled).toBe(true);
    release();
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Game of Thrones");
    expect(root.textContent).toContain("TV refresh failed. Showing saved details.");
    expect(root.textContent).not.toContain("unsafe-token");
    expect(root.querySelector('[role="alert"]') === null).toBe(true);
    expect(attempts).toBe(2);
    await act(() => root.querySelector<HTMLButtonElement>("button")?.click());
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Recovered series");
    expect(root.querySelector("output") === null).toBe(true);
    expect(attempts).toBe(3);
  } finally {
    release();
    await act(() => render(null, root));
    client.clear();
    await browser.happyDOM.close();
  }
});
