import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";

const corner = tv({
  base: [
    "pointer-events-none absolute -bottom-px -right-px",
    "flex size-14 items-end justify-end rounded-tl-full p-2.5",
    "bg-[var(--color-play-overlay)] text-[var(--color-text)]",
    "[&>svg]:size-6",
  ],
});

interface CardCornerProps {
  children: ComponentChildren;
}

export function CardCorner(props: CardCornerProps) {
  const { children } = props;
  return (
    <span class={corner()} aria-hidden="true">
      {children}
    </span>
  );
}
