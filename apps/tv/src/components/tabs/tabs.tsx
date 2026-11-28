import { tv } from "tailwind-variants";
import { focusTransition } from "../focus";

const styles = tv({
  slots: {
    list: ["flex max-w-full flex-wrap rounded-full p-0.5", "border border-[var(--color-border)]"],
    tab: [
      "min-h-6 rounded-full px-4 py-0.5",
      "text-[length:var(--type-caption)] font-semibold leading-none",
      focusTransition,
      "aria-selected:bg-[var(--color-text)] aria-selected:text-[var(--color-ink)]",
      "aria-selected:ring-inset aria-selected:ring-2",
      "aria-selected:ring-[var(--color-border)]",
      "aria-[selected=false]:hover:bg-[var(--color-panel-hover)]",
    ],
  },
});
const classes = styles();
interface TabsProps {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onSelect: (value: string) => void;
}

export function Tabs(props: TabsProps) {
  const { id, label, options, value, onSelect } = props;
  return (
    <div
      role="tablist"
      tabIndex={-1}
      aria-label={label}
      class={classes.list()}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const tabs = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]"),
        );
        const index = tabs.findIndex((tab) => tab === event.target);
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        event.preventDefault();
        tabs[next]?.focus();
      }}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          id={`${id}-tab-${option.value}`}
          aria-selected={value === option.value}
          aria-controls={`${id}-panel`}
          tabIndex={value === option.value ? 0 : -1}
          class={classes.tab()}
          data-nav-id={`${id}-tab-${option.value}`}
          data-nav-row={`${id}-tabs`}
          onFocus={() => {
            if (value !== option.value) onSelect(option.value);
          }}
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
