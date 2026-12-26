import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect } from "react";

interface SwitcherProps {
  label: string;
  cycle: (step: number) => void;
}

export function PrototypeSwitcher(props: SwitcherProps) {
  const { label, cycle } = props;
  useEffect(
    function listenForVariants() {
      function change(event: KeyboardEvent) {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.isComposing)
          return;
        if (
          event.target instanceof Element &&
          event.target.closest("input,textarea,select,[contenteditable],dialog,nav")
        )
          return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        cycle(event.key === "ArrowLeft" ? -1 : 1);
      }

      window.addEventListener("keydown", change, true);
      return () => window.removeEventListener("keydown", change, true);
    },
    [cycle],
  );
  return (
    <div className="fixed bottom-[18px] left-1/2 z-50 flex -translate-x-1/2 items-center rounded-full bg-white px-[6px] text-[14px] font-semibold text-slate-950 shadow-2xl">
      <button aria-label="Previous prototype" className="p-[12px]" onClick={() => cycle(-1)}>
        <ArrowLeft size={19} />
      </button>
      <span className="min-w-[155px] text-center" aria-live="polite">
        {label}
      </span>
      <button aria-label="Next prototype" className="p-[12px]" onClick={() => cycle(1)}>
        <ArrowRight size={19} />
      </button>
    </div>
  );
}
