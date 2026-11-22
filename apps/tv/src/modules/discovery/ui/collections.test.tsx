import { expect, test } from "bun:test";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Window } from "happy-dom";
import { App } from "../../../App";
import { FileLocationProvider } from "../../../lib/file-location";

test("home categories change captured titles and trailers, preserve their URL, and route TV cards correctly", async () => {
  const browser = new Window({ url: "file:///desktop/index.html" });
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() =>
      render(
        <FileLocationProvider>
          <App />
        </FileLocationProvider>,
        root,
      ),
    );
    const streaming = root.querySelector("#popular-panel")?.textContent;
    expect(streaming).not.toContain("listings in");
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-rent")?.click());
    expect(root.querySelector("#popular-panel")?.textContent).not.toBe(streaming);
    expect(root.querySelector("#popular-panel")?.textContent).not.toContain(
      "Rental listings in United States",
    );
    const popularTrailers = root.querySelector("#trailers-panel")?.textContent;
    await act(() => root.querySelector<HTMLButtonElement>("#trailers-tab-tv")?.click());
    expect(root.querySelector("#trailers-panel")?.textContent).not.toBe(popularTrailers);
    expect(root.querySelector("#trailers-panel")?.textContent).toContain("The Simpsons");
    expect(root.querySelectorAll("#trailers-panel a svg").length).toBeGreaterThan(0);
    expect(root.querySelector("#trailers-panel button")).toBeNull();
    expect(root.querySelector("#trailers-panel a")?.getAttribute("href")).toStartWith(
      "https://www.youtube.com/watch?v=",
    );
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-tv")?.click());
    const show = root.querySelector<HTMLAnchorElement>('[data-nav-row="popular"]');
    expect(show?.href).toContain("%2Ftv%2F");
    show?.focus();
    await act(() => show?.click());
    expect(root.querySelector("#show-title")?.textContent?.length).toBeGreaterThan(0);
    expect(root.textContent).toContain("Series cast");
    expect(root.textContent).toContain("First aired");
    expect(root.querySelector('[data-nav-id="back-to-films"]')).toBeNull();
    await act(() => {
      const home = root.querySelector<HTMLAnchorElement>('nav [data-nav-id="overview"]');
      home?.focus();
      home?.click();
    });
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(root.querySelector("#popular-tab-tv")?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement === root.querySelector('nav [data-nav-id="overview"]')).toBe(
      true,
    );
  } finally {
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
});
