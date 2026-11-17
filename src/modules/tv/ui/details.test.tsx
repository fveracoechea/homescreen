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

test("TV details delay only their section and then render the selected name", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const source = Tv.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/tv/1399", async () => {
          await ready;
          return HttpResponse.json({ name: "Game of Thrones" });
        }),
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
    expect(root.textContent).toContain("Loading TV details");
    expect(root.querySelector('[aria-busy="true"]') !== null).toBe(true);
    expect(root.querySelector("button")?.disabled).toBe(false);
    release();
    await settle();
    expect(root.querySelector("h2")?.textContent).toBe("Game of Thrones");
    expect(root.textContent).not.toContain("Loading TV details");
  } finally {
    release();
    await act(() => render(null, root));
    client.clear();
    await browser.happyDOM.close();
  }
});
