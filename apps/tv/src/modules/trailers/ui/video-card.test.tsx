import "../../../testing/dom";
import { expect, test } from "bun:test";
import { renderTrailer as render, trailerView } from "../../../testing/trailer-view";
import { VideoCard } from "./video-card";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Window } from "happy-dom";

test("trailer artwork uses a padded quarter-circle corner icon", () => {
  const markup = render(
    <VideoCard
      title="Dune"
      artwork="/media/dune.jpg"
      video={{ key: "X1aFkAkFASk", name: "Official trailer" }}
      navId="trailer-dune"
      row="trailers"
    />,
  );
  expect(markup).toContain("absolute -bottom-px -right-px");
  expect(markup).toContain("size-14");
  expect(markup).toContain("rounded-tl-full p-2.5");
  expect(markup).toContain("size-6");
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
  const rootView = createRoot(root);
  try {
    act(() =>
      rootView.render(
        trailerView(
          <VideoCard
            title="Dune"
            artwork="/media/dune.jpg"
            video={{ key: "X1aFkAkFASk", name: "Official trailer" }}
            navId="trailer-dune"
            row="trailers"
          />,
        ),
      ),
    );
    const image = root.querySelector("img");
    expect(image?.getAttribute("src")).toBe("https://i.ytimg.com/vi/X1aFkAkFASk/maxresdefault.jpg");
    Object.defineProperty(image, "naturalWidth", { value: 120 });
    act(() => {
      image?.dispatchEvent(new window.Event("load"));
    });
    expect(image?.getAttribute("src")).toBe("https://i.ytimg.com/vi/X1aFkAkFASk/hqdefault.jpg");
    act(() => {
      image?.dispatchEvent(new window.Event("error"));
    });
    expect(image?.getAttribute("src")).toBe("/media/dune.jpg");
    act(() => {
      image?.dispatchEvent(new window.Event("error"));
    });
    expect(image?.hidden).toBe(true);
    expect(root.querySelector("a")?.getAttribute("href")).toContain("X1aFkAkFASk");
  } finally {
    act(() => rootView.unmount());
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
      />,
    ),
  ).toContain('src="https://i.ytimg.com/vi/X1aFkAkFASk/maxresdefault.jpg"');
});
