import { expect, test } from "bun:test";
import { render } from "preact-render-to-string";
import { VideoCard } from "./video-card";
import { render as renderDom } from "preact";
import { Window } from "happy-dom";

test("trailer artwork stays unobstructed with a smaller translucent corner play icon", () => {
  const markup = render(
    <VideoCard
      title="Dune"
      artwork="/media/dune.jpg"
      video={{ key: "X1aFkAkFASk", name: "Official trailer" }}
      navId="trailer-dune"
      row="trailers"
    />,
  );
  expect(markup).toContain("absolute bottom-3 right-3");
  expect(markup).toContain("h-12 w-12");
  expect(markup).toContain("bg-[var(--color-play-overlay)]");
  expect(markup).not.toContain("opacity-80");
  expect(markup).not.toContain("brightness-75");
  expect(markup).not.toContain("min-h-[2.6em]");
  expect(markup).toContain("line-clamp-2");
  expect(markup).toContain('aria-label="Watch Dune: Official trailer on YouTube (new tab)"');
  expect(markup).toContain('href="https://www.youtube.com/watch?v=X1aFkAkFASk"');
});

test("missing YouTube thumbnails fall back to a smaller thumbnail, then artwork", () => {
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  try {
    renderDom(
      <VideoCard
        title="Dune"
        artwork="/media/dune.jpg"
        video={{ key: "X1aFkAkFASk", name: "Official trailer" }}
        navId="trailer-dune"
        row="trailers"
        source="live"
      />,
      root,
    );
    const image = root.querySelector("img");
    expect(image?.getAttribute("src")).toBe("https://i.ytimg.com/vi/X1aFkAkFASk/maxresdefault.jpg");
    Object.defineProperty(image, "naturalWidth", { value: 120 });
    image?.dispatchEvent(new window.Event("load"));
    expect(image?.getAttribute("src")).toBe("https://i.ytimg.com/vi/X1aFkAkFASk/hqdefault.jpg");
    image?.dispatchEvent(new window.Event("error"));
    expect(image?.getAttribute("src")).toBe("/media/dune.jpg");
    image?.dispatchEvent(new window.Event("error"));
    expect(image?.hidden).toBe(true);
    expect(root.querySelector("a")?.getAttribute("href")).toContain("X1aFkAkFASk");
  } finally {
    renderDom(null, root);
  }
});

test("live videos still have individual thumbnails when no film backdrop exists", () => {
  expect(
    render(
      <VideoCard
        title="Dune"
        artwork={null}
        video={{ key: "X1aFkAkFASk", name: "Official trailer" }}
        navId="trailer-dune"
        row="trailers"
        source="live"
      />,
    ),
  ).toContain('src="https://i.ytimg.com/vi/X1aFkAkFASk/maxresdefault.jpg"');
});
