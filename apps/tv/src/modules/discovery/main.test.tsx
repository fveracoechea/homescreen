import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { FileLocationProvider } from "../../lib/file-location";
import { Discovery } from "./main";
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
  document.body.append(root);
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <Discovery.UI.Home />
            <Discovery.UI.Credits />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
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
    expect(root.textContent).toContain("not endorsed or certified by TMDB");
    expect(root.querySelector('[data-nav-id="browse-films"]')).toBeNull();
  } finally {
    await act(() => render(null, root));
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});
