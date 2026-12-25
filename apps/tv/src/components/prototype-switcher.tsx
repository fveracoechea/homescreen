import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect, type ReactNode } from "react";

interface SwitcherProps {
  label: string;
  previous: () => void;
  next: () => void;
  children: ReactNode;
}

export function PrototypeSwitcher(props: SwitcherProps) {
  const { previous, next, label, children } = props;
  useEffect(
    function listenForVariantKeys() {
      function cycle(event: KeyboardEvent) {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (
          event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest("input, textarea, select"))
        )
          return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        event.stopPropagation();
        if (event.key === "ArrowLeft") previous();
        else next();
      }

      window.addEventListener("keydown", cycle, true);
      return () => window.removeEventListener("keydown", cycle, true);
    },
    [previous, next],
  );

  return (
    <nav
      aria-label="Home prototypes"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-white/30 bg-slate-950 p-1 text-sm text-white shadow-2xl"
    >
      <button
        type="button"
        aria-label="Previous prototype"
        className="grid size-11 place-items-center rounded-full hover:bg-white/20"
        onClick={previous}
      >
        <ChevronLeftIcon />
      </button>
      <strong aria-live="polite" className="min-w-20 text-center">
        {label}
      </strong>
      {children}
      <button
        type="button"
        aria-label="Next prototype"
        className="grid size-11 place-items-center rounded-full hover:bg-white/20"
        onClick={next}
      >
        <ChevronRightIcon />
      </button>
    </nav>
  );
}
