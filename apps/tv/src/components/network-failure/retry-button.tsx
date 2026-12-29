import { RefreshCwIcon } from "lucide-react";
import { Button, type ButtonProps } from "../button/button";

interface RetryButtonProps extends Omit<
  ButtonProps,
  "children" | "ref" | "disabled" | "aria-busy"
> {
  pending: boolean;
  focusAfter?: () => HTMLElement | null | undefined;
}

export function RetryButton(props: RetryButtonProps) {
  const { pending, focusAfter, onClick, ...button } = props;
  return (
    <Button
      {...button}
      aria-disabled={pending}
      ref={(node) => {
        if (!node || !focusAfter) return;
        return () => {
          const { ownerDocument } = node;
          if (ownerDocument.activeElement !== node) return;
          queueMicrotask(() => {
            const active = ownerDocument.activeElement;
            if (!node.isConnected && (active === ownerDocument.body || active === node))
              focusAfter()?.focus({ preventScroll: true });
          });
        };
      }}
      onClick={(event) => {
        if (!pending) onClick?.(event);
      }}
    >
      <RefreshCwIcon
        aria-hidden="true"
        className={pending ? "size-5 motion-safe:animate-spin" : "size-5"}
      />
      {pending ? "Retrying…" : "Try again"}
    </Button>
  );
}
