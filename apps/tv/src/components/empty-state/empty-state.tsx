import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Text } from "../typography/typography";

const styles = tv({
  slots: {
    root: [
      "flex min-h-[12rem] flex-col items-start gap-5 sm:flex-row",
      "sm:items-center",
      "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
      "px-6 py-8 sm:px-8",
    ],
    icon: "shrink-0 text-[var(--color-muted)] [&>svg]:size-10",
    copy: "min-w-0 max-w-[44ch] space-y-2",
  },
});
const classes = styles();

interface EmptyStateProps {
  icon: ComponentChildren;
  title: string;
  description: string;
}

export function EmptyState(props: EmptyStateProps) {
  const { icon, title, description } = props;
  return (
    <div class={classes.root()}>
      <div class={classes.icon()} aria-hidden="true">
        {icon}
      </div>
      <div class={classes.copy()}>
        <Text as="h3" size="body" class="font-semibold">
          {title}
        </Text>
        <Text as="p" size="caption" tone="muted">
          {description}
        </Text>
      </div>
    </div>
  );
}
