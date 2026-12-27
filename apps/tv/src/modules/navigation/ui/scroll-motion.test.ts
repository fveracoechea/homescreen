import "../../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { ownScrollMotion } from "./scroll-motion";

test("page scroll passes through an intermediate position before revealing its target", () => {
  Object.defineProperties(document.documentElement, {
    clientHeight: { value: 500 },
    scrollHeight: { value: 2_000 },
  });
  const target = document.createElement("section");
  document.body.append(target);
  const bounds = spyOn(target, "getBoundingClientRect").mockImplementation(
    () => new window.DOMRect(0, 750 - window.scrollY, 200, 100),
  );
  const callbacks: FrameRequestCallback[] = [];
  const schedule = spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    callbacks.push(callback);
    return callbacks.length;
  });
  const clock = spyOn(window.performance, "now").mockReturnValue(1_000);
  const motion = ownScrollMotion(window);
  try {
    motion.start(target);
    expect(window.scrollY).toBe(0);
    callbacks.shift()?.(1_075);
    expect(window.scrollY).toBeGreaterThan(0);
    expect(window.scrollY).toBeLessThan(350);
    callbacks.shift()?.(1_250);
    expect(window.scrollY).toBe(350);
    expect(callbacks).toHaveLength(0);
  } finally {
    motion.cancel();
    clock.mockRestore();
    schedule.mockRestore();
    bounds.mockRestore();
    target.remove();
  }
});
