import { tv } from "tailwind-variants";

export const segmentedControl = tv({
  slots: {
    group: [
      "flex max-w-full flex-wrap gap-1 rounded-lg border border-[var(--color-border)] p-[max(0px,calc(0.375rem-1px))] [--focus-offset:0px]",
      "bg-[var(--color-control-track)] focus-within:[outline-color:var(--color-focus)]",
    ],
    item: [
      "min-h-10 rounded-[var(--radius-control)] px-5 py-0.5",
      "text-[length:var(--type-caption)] font-semibold leading-none",
      "focus:[outline-style:none]",
    ],
  },
  variants: {
    selected: {
      true: { item: "bg-[var(--color-text)] text-[var(--color-ink)]" },
      false: {
        item: [
          "hover:bg-[var(--color-panel-hover)]",
          "focus-visible:aria-[selected=false]:bg-[var(--color-panel-hover)]",
        ],
      },
    },
  },
});
