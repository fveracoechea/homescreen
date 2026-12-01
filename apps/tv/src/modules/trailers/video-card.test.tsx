import "../../testing/dom";
import { expect, test } from "bun:test";
import { renderToStaticMarkup as render } from "react-dom/server";
import { VideoCard } from "./video-card";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Window } from "happy-dom";
import { VideoLink } from "./video-link";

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
        <VideoCard
          title="Dune"
          artwork="/media/dune.jpg"
          video={{ key: "X1aFkAkFASk", name: "Official trailer" }}
          navId="trailer-dune"
          row="trailers"
        />,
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

test("webOS trailer actions launch the exact video in YouTube without a browser link", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  const calls: { uri: string; parameters: unknown }[] = [];
  let reply: (message: string) => void = () => {};
  Object.assign(browser, {
    PalmSystem: {},
    PalmServiceBridge: function () {
      return {
        onservicecallback: (_message: string) => {},
        call(uri: string, parameters: string) {
          calls.push({ uri, parameters: JSON.parse(parameters) });
          reply = this.onservicecallback;
        },
        cancel() {},
      };
    },
  });
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  const trailer = { key: "X1aFkAkFASk", name: "Official trailer" };
  const clip = { key: "dQw4w9WgXcQ", name: "Clip" };
  try {
    await act(async () =>
      rootView.render(
        <>
          <VideoCard title="Dune" artwork={null} video={trailer} navId="trailer" row="videos" />
          <VideoLink video={clip} navId="clip" row="videos" />
          <VideoLink video={{ key: "v=invalid", name: "Invalid" }} navId="invalid" row="videos" />
        </>,
      ),
    );
    expect(root.querySelectorAll("a")).toHaveLength(0);
    expect(root.querySelectorAll("button")).toHaveLength(2);
    const button = root.querySelector<HTMLButtonElement>('[data-nav-id="trailer"]');
    await act(async () => {
      button?.focus();
      button?.click();
      button?.click();
    });
    expect(calls).toEqual([
      {
        uri: "luna://com.webos.applicationManager/launch",
        parameters: { id: "youtube.leanback.v4", params: { contentTarget: "v=X1aFkAkFASk" } },
      },
    ]);
    await act(async () => {
      reply('{"returnValue":false,"errorCode":-101}');
      await Bun.sleep(0);
    });
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      "Could not open the YouTube app",
    );
    expect(document.activeElement === button).toBe(true);
    await act(async () => {
      button?.click();
      reply('{"returnValue":true}');
      await Bun.sleep(0);
    });
    expect(root.querySelector('[role="alert"]') === null).toBe(true);
    await act(async () => {
      root.querySelector<HTMLButtonElement>('[data-nav-id="clip"]')?.click();
      reply('{"returnValue":true}');
    });
    expect(calls.at(-1)?.parameters).toEqual({
      id: "youtube.leanback.v4",
      params: { contentTarget: "v=dQw4w9WgXcQ" },
    });
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});
