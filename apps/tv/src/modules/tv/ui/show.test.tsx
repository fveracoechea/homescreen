import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { App } from "../../../App";
import { FileLocationProvider } from "../../../lib/file-location";

async function mount(route: string) {
  const browser = new Window({
    url: `file:///desktop/index.html?route=${encodeURIComponent(route)}`,
  });
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  await act(() =>
    render(
      <FileLocationProvider>
        <App />
      </FileLocationProvider>,
      root,
    ),
  );
  return {
    root,
    async dispose() {
      await act(() => render(null, root));
      await browser.happyDOM.close();
    },
  };
}

test("a TV deep link composes series metadata with aggregate cast roles and remote targets", async () => {
  const fixture = await mount("/tv/84773");
  const { root } = fixture;
  try {
    expect(root.querySelector("#show-title")?.textContent).toBe(
      "The Lord of the Rings: The Rings of Power",
    );
    expect(root.textContent).toContain("3 seasons / 24 episodes");
    expect(root.querySelector("#cast-heading")?.textContent).toBe("Series cast");
    expect(root.querySelectorAll('[data-nav-row="cast"]')).toHaveLength(10);
    const galadriel = root.querySelector<HTMLElement>('[data-nav-id="cast-1321628"]');
    expect(galadriel?.getAttribute("aria-label")).toBe("Morfydd Clark, Galadriel");
    galadriel?.focus();
    expect(document.activeElement === galadriel).toBe(true);
    expect(root.textContent).toContain("First aired");
    expect(root.textContent).not.toContain("Release date (TMDB)");
    expect(root.querySelector('[data-nav-row="watch-region"]')).not.toBeNull();
    expect(root.querySelector('[data-nav-id="watch-source"]')).not.toBeNull();
  } finally {
    await fixture.dispose();
  }
});

test("unknown TV deep links retain an actionable home recovery", async () => {
  const fixture = await mount("/tv/99999999999");
  const { root } = fixture;
  try {
    expect(root.querySelector("h1")?.textContent).toBe("TV show not found");
    await act(() =>
      root.querySelector<HTMLAnchorElement>('[data-nav-id="back-to-films"]')?.click(),
    );
    expect(root.querySelector("#featured-title")?.textContent).toBe("Dune: Part Two");
  } finally {
    await fixture.dispose();
  }
});
