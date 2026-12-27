import type { ComponentProps } from "react";
import { tv, type VariantProps } from "tailwind-variants";
import { focusRing } from "../focus";

const button = tv({
  base: [
    focusRing,
    "inline-flex items-center justify-center",
    "gap-3 rounded-[var(--radius-control)] border border-transparent",
    "font-semibold",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
  variants: {
    size: {
      regular: [
        "min-h-[var(--control-size)] px-6 py-3",
        "text-[length:var(--type-body)] leading-none",
      ],
      small: "min-h-11 px-5 py-2 text-[length:var(--type-caption)] leading-none",
      pill: "min-h-11 rounded-full px-4 py-2 text-[length:var(--type-caption)] leading-none",
      icon: "size-10 shrink-0",
      square: "size-[var(--control-size)] shrink-0",
    },
    variant: {
      primary: "bg-[var(--color-text)] text-[var(--color-ink)] hover:bg-white",
      secondary: [
        "bg-[var(--color-panel)] text-[var(--color-text)]",
        "hover:bg-[var(--color-panel-hover)]",
      ],
      ghost: "text-[var(--color-text)] [--focus-offset:0px] hover:bg-[var(--color-panel)]",
    },
  },
  defaultVariants: { variant: "primary", size: "regular" },
});

export interface ButtonProps
  extends
    Omit<ComponentProps<"button">, "className" | "disabled" | "aria-busy">,
    VariantProps<typeof button> {
  className?: string;
  disabled?: boolean;
  "aria-busy"?: boolean | "true" | "false";
}

interface ButtonLinkProps
  extends Omit<ComponentProps<"a">, "className" | "href" | "role">, VariantProps<typeof button> {
  className?: string;
  href: string;
}

export function ButtonLink(props: ButtonLinkProps) {
  const { variant, size, className, children, ...rest } = props;
  return (
    <a {...rest} className={button({ variant, size, class: className })}>
      {children}
    </a>
  );
}

/** Actions never submit implicitly; busy actions cannot activate twice. */
export function Button(props: ButtonProps) {
  const {
    variant,
    size,
    ref,
    className,
    type = "button",
    disabled,
    "aria-busy": busy,
    ...otherProps
  } = props;
  return (
    <button
      {...otherProps}
      ref={ref ?? null}
      type={type}
      aria-busy={busy}
      disabled={disabled || busy === true || busy === "true"}
      className={button({ variant, size, class: className })}
    />
  );
}
