import "../../testing/dom";
import { act } from "react";
import { expect, test } from "bun:test";
import { createRoot } from "react-dom/client";
import { Window } from "happy-dom";
import { Options } from "./options";
import { WatchGuide } from "./main";

test("missing regional listings do not claim worldwide unavailability or invent playback links", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  try {
    act(() => rootView.render(<Options availability={null} />));
    expect(root.textContent).not.toContain("No listed options for this region.");
    expect(root.querySelector("p")?.textContent).toContain("for this region");
    expect(root.querySelector("h3")?.textContent).toBe("No watch options listed");
    expect(root.querySelector("svg")?.parentElement?.getAttribute("aria-hidden")).toBe("true");
    expect(root.textContent).not.toContain("Check options on TMDB");
    expect(root.querySelectorAll("a")).toHaveLength(0);
    expect(root.textContent).not.toContain("Netflix");
  } finally {
    act(() => rootView.unmount());
  }
});

test("watch options group larger provider listings under their available categories", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  try {
    act(() =>
      rootView.render(
        <WatchGuide.UI.Options
          availability={{
            link: "https://www.themoviedb.org/movie/11/watch",
            flatrate: [
              {
                id: 1,
                name: "Streaming service",
                logo: "https://image.tmdb.org/t/p/w185/service.jpg",
              },
            ],
            rent: [{ id: 2, name: "Rental service", logo: null }],
            buy: [{ id: 3, name: "Purchase service", logo: null }],
            free: [],
            ads: [{ id: 4, name: "Ad-supported service", logo: null }],
          }}
        />,
      ),
    );
    expect([...root.querySelectorAll("h3")].map((heading) => heading.textContent)).toEqual([
      "Streaming",
      "Rent",
      "Buy",
      "Free with ads",
    ]);
    for (const [category, name] of [
      ["flatrate", "Streaming service"],
      ["rent", "Rental service"],
      ["buy", "Purchase service"],
      ["ads", "Ad-supported service"],
    ]) {
      expect(root.querySelector(`[aria-labelledby="watch-${category}"]`)?.textContent).toBe(name);
      expect(root.querySelector(`#watch-${category}`)?.tagName).toBe("H3");
    }
    const image = root.querySelector<HTMLImageElement>("img");
    expect(image?.getAttribute("src")).toBe("https://image.tmdb.org/t/p/w185/service.jpg");
    expect(image?.getAttribute("alt")).toBe("");
    image?.dispatchEvent(new window.Event("error"));
    expect(image?.hidden).toBe(true);
    expect(root.querySelector("#watch-free")).toBeNull();
    expect(root.querySelectorAll("a")).toHaveLength(0);
    expect(root.textContent).not.toContain("In theaters");
  } finally {
    act(() => rootView.unmount());
  }
});
