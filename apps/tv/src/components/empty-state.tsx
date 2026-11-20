import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Text } from "./typography";

const styles = tv({
  slots: {
    root: [
      "flex min-h-[18rem] flex-col items-center justify-center gap-5",
      "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
      "px-8 py-10 text-center",
    ],
    icon: "text-[var(--color-muted)] [&>svg]:h-12 [&>svg]:w-12",
    copy: "max-w-[32ch] space-y-3",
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
        <Text as="h3" size="heading">
          {title}
        </Text>
        <Text as="p" tone="muted">
          {description}
        </Text>
      </div>
    </div>
  );
}
