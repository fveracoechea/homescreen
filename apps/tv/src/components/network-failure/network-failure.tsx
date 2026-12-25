import { RefreshCwIcon, WifiOffIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import { Button } from "../button/button";
import { Stack } from "../layout/layout";
import { Text } from "../typography/typography";

const styles = tv({
  slots: {
    panel: "py-24",
    copy: "max-w-[42ch]",
    icon: "mb-2 h-9 w-9 text-[var(--color-muted)]",
  },
});
const classes = styles();

interface NetworkFailureProps {
  title: string;
  onRetry: () => void;
  navId: string;
}

export function NetworkFailure(props: NetworkFailureProps) {
  const { title, onRetry, navId } = props;
  return (
    <section className={classes.panel()} aria-labelledby={`${navId}-title`}>
      <Stack>
        <WifiOffIcon className={classes.icon()} aria-hidden="true" />
        <div role="alert">
          <Text as="h1" size="title" id={`${navId}-title`}>
            {title}
          </Text>
          <Text as="p" tone="muted" className={classes.copy()}>
            Check your connection and try again.
          </Text>
        </div>
        <div>
          <Button
            size="small"
            variant="secondary"
            onClick={onRetry}
            data-nav-id={navId}
            data-nav-row="detail-recovery"
            data-nav-fallback="content"
          >
            <RefreshCwIcon aria-hidden="true" className="size-5" /> Try again
          </Button>
        </div>
      </Stack>
    </section>
  );
}
