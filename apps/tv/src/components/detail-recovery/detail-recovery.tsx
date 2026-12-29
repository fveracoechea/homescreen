import { WifiOffIcon } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useTransition, type ReactNode } from "react";
import { tv } from "tailwind-variants";
import { RetryButton } from "../network-failure/retry-button";
import { Page, Stack } from "../layout/layout";
import { Text } from "../typography/typography";

const styles = tv({
  slots: {
    panel: "py-24",
    copy: "max-w-[42ch]",
    icon: "mb-2 h-9 w-9 text-[var(--color-muted)]",
  },
});
const classes = styles();

interface DetailRecoveryProps {
  children: ReactNode;
  result: Pick<UseQueryResult<unknown, unknown>, "isError" | "isPending" | "refetch">;
  failureTitle: string;
  navId: string;
}

export function DetailRecovery(props: DetailRecoveryProps) {
  const { children, result, failureTitle, navId } = props;
  const [retrying, startRetry] = useTransition();

  if (!result.isError && !(result.isPending && retrying)) return children;

  return (
    <Page>
      <section className={classes.panel()} aria-labelledby={`${navId}-title`}>
        <Stack>
          <WifiOffIcon className={classes.icon()} aria-hidden="true" />
          <div role="alert">
            <Text as="h1" size="title" id={`${navId}-title`}>
              {failureTitle}
            </Text>
            <Text as="p" tone="muted" className={classes.copy()}>
              Check your connection and try again.
            </Text>
          </div>
          <div>
            <RetryButton
              size="small"
              variant="secondary"
              onClick={() => {
                startRetry(async () => {
                  await result.refetch({ cancelRefetch: false });
                });
              }}
              pending={retrying}
              focusAfter={() => document.querySelector<HTMLElement>('[data-nav-id="detail-back"]')}
              data-nav-id={navId}
              data-nav-row="detail-recovery"
              data-nav-fallback="content"
            />
          </div>
        </Stack>
      </section>
    </Page>
  );
}
