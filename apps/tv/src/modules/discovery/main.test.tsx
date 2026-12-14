import "../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { createTvRouter } from "../../router";
import { mediaResponse } from "../../testing/media-fixtures";

test("discovery uses live requests without mode configuration and preserves launcher and credits", async () => {
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => mediaResponse(input, init),
      {
        preconnect: globalThis.fetch.preconnect,
      },
    ),
  );
  const client = new QueryClient();
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const history = createMemoryHistory();
  const router = createTvRouter(client, history);
  document.body.append(root);
  try {
    await act(async () =>
      rootView.render(
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      ),
    );
    for (let pass = 0; pass < 4; pass += 1)
      await act(async () => {
        await Bun.sleep(20);
      });
    expect(root.querySelector("h1")?.id).toBe("home-heading");
    expect(root.querySelector("#trending-panel")?.textContent).toContain("Dune: Part Two");
    expect(root.querySelectorAll("input, form")).toHaveLength(0);
    expect(root.querySelectorAll('a[data-nav-row="trending"]')).toHaveLength(7);
    expect(
      root.querySelectorAll('[data-nav-row="app-tiles"][aria-label^="Preview "]'),
    ).toHaveLength(9);
    expect(root.textContent).not.toContain("TMDB snapshot");
    await act(async () => {
      await router.navigate({ to: "/settings" });
    });
    expect(root.textContent).toContain("not endorsed or certified by TMDB");
    expect(root.querySelector('[data-nav-id="browse-films"]')).toBeNull();
  } finally {
    await act(async () => rootView.unmount());
    history.destroy();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});
