import type { Phase, Snapshot } from "./protocol";

export const counters = { moves: 0, updates: 0, dialogs: 0 };

function snapshot(): Snapshot {
  return {
    ...counters,
    revision: Number(document.querySelector("#revision")?.getAttribute("data-revision") ?? 0),
    focused: document.activeElement?.hasAttribute("data-row")
      ? `${document.activeElement.getAttribute("data-row")}:${document.activeElement.getAttribute("data-col")}`
      : null,
    dialogOpen: !!document.querySelector('[role="dialog"]'),
    buttons: document.querySelectorAll("main button").length,
    recommendations: document.querySelectorAll(".poster").length,
  };
}

function nextPaintOpportunity() {
  return new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

function navigate(event: KeyboardEvent) {
  if (!event.key.startsWith("Arrow") || document.querySelector('[role="dialog"]')) return;
  const current = document.activeElement;
  if (!(current instanceof HTMLElement) || !current.hasAttribute("data-row")) return;
  event.preventDefault();
  let row = Number(current.dataset.row);
  let column = Number(current.dataset.col);
  const lengths = [6, 12, 12, 12, 4];
  if (event.key === "ArrowDown") row = (row + 1) % lengths.length;
  if (event.key === "ArrowUp") row = (row + lengths.length - 1) % lengths.length;
  if (event.key === "ArrowRight") column = (column + 1) % lengths[row];
  if (event.key === "ArrowLeft") column = (column + lengths[row] - 1) % lengths[row];
  column = Math.min(column, lengths[row] - 1);
  const next = document.querySelector<HTMLButtonElement>(
    `[data-row="${row}"][data-col="${column}"]`,
  );
  if (next) {
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    counters.moves++;
  }
}

export function installWorkload(update: () => void) {
  document.addEventListener("keydown", navigate);
  window.prototype = {
    launcherReadyMs: 0,
    get ready() {
      return (
        !!document.querySelector('[data-recommendations="ready"]') &&
        Array.from(document.images).every((image) => image.complete)
      );
    },
    snapshot,
    update,
    async run(phase: Phase, scale = 1) {
      const start = performance.now();
      const latencyMs: number[] = [];
      const requested = Math.max(
        1,
        Math.round({ idle: 1, navigation: 180, updates: 120, dialogs: 20 }[phase] * scale),
      );
      const operations = phase === "dialogs" ? Math.max(2, requested + (requested % 2)) : requested;
      if (phase === "idle") {
        await new Promise((resolve) => setTimeout(resolve, 5000 * scale));
      } else {
        for (let index = 0; index < operations; index++) {
          const before = performance.now();
          if (phase === "navigation") {
            const key = index % 12 === 11 ? "ArrowDown" : "ArrowRight";
            document.activeElement?.dispatchEvent(
              new KeyboardEvent("keydown", { key, bubbles: true }),
            );
          }
          if (phase === "updates") update();
          if (phase === "dialogs") {
            if (index % 2 === 0) document.querySelector<HTMLButtonElement>(".poster")?.click();
            else document.querySelector<HTMLButtonElement>('[role="dialog"] button')?.click();
          }
          await nextPaintOpportunity();
          latencyMs.push(performance.now() - before);
          if (phase === "updates" && snapshot().revision !== counters.updates)
            throw new Error("Home update did not commit before the next step");
          if (phase === "dialogs" && snapshot().dialogOpen !== (index % 2 === 0))
            throw new Error("Dialog state did not commit before the next step");
          const delay = 50 - (performance.now() - before);
          if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
      return { elapsedMs: performance.now() - start, operations, latencyMs, snapshot: snapshot() };
    },
  };
}
