import { segmentedControl } from "../segmented-control";

const classes = segmentedControl();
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
      data-slot="tabs"
      role="tablist"
      tabIndex={-1}
      aria-label={label}
      className={classes.group()}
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
          className={classes.item({ selected: value === option.value })}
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
