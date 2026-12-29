import { allowsNavigationMotion } from "../../../lib/navigation-motion";

function pixels(value: string) {
  return Number.parseFloat(value) || 0;
}

function nearestPageTop(view: Window, target: HTMLElement) {
  const viewport = target.ownerDocument.documentElement;
  const padding = view.getComputedStyle(viewport);
  const margin = view.getComputedStyle(target);
  const box = target.getBoundingClientRect();
  const top = box.top - pixels(margin.scrollMarginTop) - pixels(padding.scrollPaddingTop);
  const bottom = box.bottom + pixels(margin.scrollMarginBottom) - pixels(padding.scrollPaddingTop);
  const height =
    viewport.clientHeight - pixels(padding.scrollPaddingTop) - pixels(padding.scrollPaddingBottom);
  if ((top >= 0 && bottom <= height) || (top < 0 && bottom > height)) return view.scrollY;
  const fits = bottom - top <= height;
  const delta = (top < 0 ? fits : !fits) ? top : bottom - height;
  return Math.max(0, Math.min(view.scrollY + delta, viewport.scrollHeight - viewport.clientHeight));
}

const duration = 150;

export function ownScrollMotion(view: Window) {
  let stop: (() => void) | undefined;

  function cancel() {
    stop?.();
    stop = undefined;
  }

  function start(target: HTMLElement) {
    const initialTop = view.scrollY;
    const top = nearestPageTop(view, target);
    if (Math.abs(top - initialTop) <= 1) return;
    const begin = view.performance.now();
    let frame = view.requestAnimationFrame(tick);
    stop = () => view.cancelAnimationFrame(frame);

    function tick(now: number) {
      const progress = Math.max(0, Math.min(1, (now - begin) / duration));
      const eased = 1 - (1 - progress) ** 3;
      view.scrollTo({ top: initialTop + (top - initialTop) * eased, behavior: "instant" });
      if (progress < 1) frame = view.requestAnimationFrame(tick);
      else cancel();
    }
  }

  return {
    start,
    cancel,
    isActive: () => stop !== undefined,
    allowsAnimation: () => allowsNavigationMotion(view),
  };
}
