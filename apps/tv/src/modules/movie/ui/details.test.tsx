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

test("movie details show a section skeleton until the selected title arrives", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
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
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <Movie.UI.Details source={source} id={11} />
        </QueryClientProvider>,
        root,
      ),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(root.textContent).toContain("Loading movie details");
    expect(root.querySelector('[aria-busy="true"]') !== null).toBe(true);
    release();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(root.querySelector("h2")?.textContent).toBe("Star Wars");
    expect(root.textContent?.includes("Loading movie details")).toBe(false);
  } finally {
    release();
    await act(() => render(null, root));
    client.clear();
    await browser.happyDOM.close();
  }
});
