import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Lists } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";
const client = new QueryClient();

test("the list editor retains saved items after a rejected write and confirms only an explicit successful write", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let writes = 0;
  let added = false;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/list/7", () =>
        HttpResponse.json({
          results: [{ title: "Saved movie" }, ...(added ? [{ title: "Added movie" }] : [])],
        }),
      ),
      http.post("https://api.themoviedb.org/4/list/7/items", () => {
        writes++;
        if (writes === 1)
          return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 403 });
        added = true;
        return HttpResponse.json({
          success: true,
          results: [{ media_id: 11, media_type: "movie", success: true }],
        });
      }),
    ]),
  });
  const source = Lists.create({ api });
  async function settle() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
  }
  async function add() {
    await act(() =>
      Array.from(root.querySelectorAll("button"))
        .find((button) => button.textContent === "Add mock movie")
        ?.click(),
    );
    await settle();
  }
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <Lists.UI.Editor source={source} id={7} />
        </QueryClientProvider>,
        root,
      ),
    );
    await settle();
    await settle();
    expect(root.textContent).toContain("Saved movie");
    expect(writes).toBe(0);
    await add();
    expect(root.textContent).toContain("List update failed. Saved items are unchanged.");
    expect(root.textContent).toContain("Saved movie");
    expect(root.textContent).not.toContain("Items added");
    expect(root.textContent).not.toContain("unsafe upstream");
    expect(writes).toBe(1);
    await add();
    await settle();
    expect(root.textContent).toContain("Items added");
    expect(root.textContent).toContain("Added movie");
    expect(root.textContent).not.toContain("List update failed");
    await act(() => api.session.replace(null));
    await settle();
    expect(root.textContent).toContain("No mock account is signed in");
    expect(root.textContent).not.toContain("Saved movie");
  } finally {
    await act(() => render(null, root));
    source.dispose();
    client.clear();
    await browser.happyDOM.close();
  }
});
