import type { ReactNode } from "react";
import { tv, type VariantProps } from "tailwind-variants";

const text = tv({
  base: "m-0",
  variants: {
    size: {
      display: [
        "text-[length:var(--type-display)] font-semibold",
        "leading-[1.05] tracking-[-0.045em]",
      ],
      title: [
        "text-[length:var(--type-title)] font-semibold",
        "leading-[1.15] tracking-[-0.025em]",
      ],
      heading: "text-[length:var(--type-heading)] font-semibold leading-tight",
      body: "max-w-[55ch] text-[length:var(--type-body)] leading-[1.4]",
      caption: "text-[length:var(--type-caption)] leading-[1.35]",
      label: "text-[length:var(--type-label)] font-semibold leading-[1.35]",
      cardTitle: "text-[length:var(--type-card-title)] leading-[1.3]",
      cardSubtitle: "text-[length:var(--type-card-subtitle)] leading-[1.35]",
    },
    tone: {
      default: "text-[var(--color-text)]",
      muted: "text-[var(--color-muted)]",
    },
  },
  defaultVariants: { size: "body", tone: "default" },
});

interface TextProps extends VariantProps<typeof text> {
  as: "h1" | "h2" | "h3" | "p" | "span" | "dt" | "dd";
  id?: string;
  tabIndex?: number;
  className?: string;
  "data-slot"?: string;
  children: ReactNode;
}

/** Semantic element and visual scale are explicit, independent choices. */
export function Text(props: TextProps) {
  const {
    as: Element,
    size,
    tone,
    id,
    tabIndex,
    className,
    children,
    "data-slot": slot = "text",
  } = props;
  return (
    <Element
      data-slot={slot}
      id={id}
      tabIndex={tabIndex}
      className={text({ size, tone, class: className })}
    >
      {children}
    </Element>
  );
}
