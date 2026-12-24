import "../../testing/dom";
import { expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { onlineManager } from "@tanstack/react-query";
import { trailerView } from "../../testing/trailer-view";

test("webOS trailer actions launch the exact YouTube video while offline and ignore duplicate activation", async () => {
  const calls: { uri: string; parameters: unknown; reply(message: string): void }[] = [];
  let cancelled = 0;
  Object.assign(window, {
    PalmSystem: {},
    PalmServiceBridge: class {
      onservicecallback = (_message: string) => {};
      call(uri: string, parameters: string) {
        calls.push({ uri, parameters: JSON.parse(parameters), reply: this.onservicecallback });
      }
      cancel() {
        cancelled += 1;
      }
    },
  });
  const { Trailers } = await import("./main");
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  const trailer = { key: "X1aFkAkFASk", name: "Official trailer" };
  const clip = { key: "dQw4w9WgXcQ", name: "Clip" };
  const online = onlineManager.isOnline();
  try {
    onlineManager.setOnline(false);
    await act(async () =>
      rootView.render(
        trailerView(
          <>
            <Trailers.UI.VideoCard
              title="Dune"
              artwork={null}
              video={trailer}
              navId="trailer"
              row="videos"
            />
            <Trailers.UI.VideoLink video={clip} navId="clip" row="videos" />
            <Trailers.UI.VideoLink
              video={{ key: "v=invalid", name: "Invalid" }}
              navId="invalid"
              row="videos"
            />
          </>,
        ),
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
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      uri: "luna://com.webos.applicationManager/launch",
      parameters: { id: "youtube.leanback.v4", params: { contentTarget: "v=X1aFkAkFASk" } },
    });
    await act(async () => {
      calls[0]?.reply('{"returnValue":false,"errorCode":-101}');
      await Bun.sleep(10);
    });
    expect(root.querySelector('[role="alert"]')?.textContent).toBe(
      "Could not open the YouTube app. Try again.",
    );
    expect(document.activeElement === button).toBe(true);
    await act(async () => button?.click());
    await act(async () => {
      calls[1]?.reply('{"returnValue":true}');
      await Bun.sleep(10);
    });
    expect(root.querySelector('[role="alert"]') === null).toBe(true);
    await act(async () => root.querySelector<HTMLButtonElement>('[data-nav-id="clip"]')?.click());
    expect(calls[2]?.parameters).toEqual({
      id: "youtube.leanback.v4",
      params: { contentTarget: "v=dQw4w9WgXcQ" },
    });
    await act(async () => {
      button?.click();
      rootView.unmount();
    });
    expect(calls).toHaveLength(3);
  } finally {
    await act(async () => rootView.unmount());
    root.remove();
    onlineManager.setOnline(online);
  }
  expect(cancelled).toBe(3);
  calls[2]?.reply('{"returnValue":true}');
  expect(cancelled).toBe(3);
});
