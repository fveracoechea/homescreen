import "../../testing/dom";
import { expect, spyOn, test, vi } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { nordWallpapers } from "../../design-tokens/theme";
import { Wallpaper } from "./main";

test("Home rotates in shuffled order and reshuffles on relaunch", async () => {
  Object.assign(globalThis, { location: window.location });
  Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
  const first = Promise.withResolvers<void>();
  const selected = nordWallpapers[0];
  const next = nordWallpapers.at(-1) ?? selected;
  const random = spyOn(Math, "random").mockReturnValue(0.999);
  const decode = spyOn(window.HTMLImageElement.prototype, "decode").mockImplementation(function (
    this: HTMLImageElement,
  ) {
    return this.src.endsWith(`/${selected.file}`) ? first.promise : Promise.resolve();
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  const current = () => container.querySelector<HTMLElement>('[data-slot="home-wallpaper"]');
  vi.useFakeTimers();
  try {
    await act(async () => root.render(<Wallpaper.UI.Home />));
    await act(async () => vi.advanceTimersByTime(7_999));
    expect(current()?.style.backgroundImage).toContain("data:image/png");
    await act(async () => vi.advanceTimersByTime(1));
    expect(current()?.style.backgroundImage).toContain(`/${next.file}`);
    await act(async () => first.resolve());
    expect(current()?.style.backgroundImage).toContain(`/${next.file}`);
    random.mockReturnValue(0);
    await act(async () => document.dispatchEvent(new window.Event("webOSRelaunch")));
    expect(current()?.style.backgroundImage).toContain(`/${next.file}`);
    await act(async () => vi.advanceTimersByTime(8_000));
    expect(current()?.style.backgroundImage).toContain(`/${selected.file}`);
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    decode.mockRestore();
    random.mockRestore();
  }
});
