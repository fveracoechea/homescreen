import "../../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { nordWallpapers } from "../../../design-tokens/theme";
import { Home } from "./main";

test("Home shows the selected wallpaper's preview until its full photo decodes", async () => {
  Object.assign(globalThis, { location: window.location });
  Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
  const selected = nordWallpapers[1];
  document.documentElement.dataset.homeWallpaper = String(selected.id);
  const decoded = Promise.withResolvers<void>();
  const decode = spyOn(window.HTMLImageElement.prototype, "decode").mockImplementation(function (
    this: HTMLImageElement,
  ) {
    return this.src.endsWith(`/${selected.file}`) ? decoded.promise : Promise.resolve();
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  const current = () => container.querySelector<HTMLElement>('[data-slot="home-wallpaper"]');
  try {
    await act(async () => root.render(<Home />));
    expect(current()?.style.backgroundImage).toContain(selected.preview);
    await act(async () => decoded.resolve());
    expect(current()?.style.backgroundImage).toContain(`/wallpapers/${selected.file}`);
  } finally {
    await act(async () => root.unmount());
    decode.mockRestore();
    delete document.documentElement.dataset.homeWallpaper;
  }
});
