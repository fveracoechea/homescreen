import type { ComponentProps } from "preact";
import { tv, type VariantProps } from "tailwind-variants";
import { focusRing } from "./focus";

const button = tv({
  base: [
    focusRing,
    "inline-flex min-h-[var(--control-size)] items-center justify-center",
    "gap-3 rounded-[var(--radius-control)] border border-transparent",
    "px-6 py-3 text-[length:var(--type-body)] font-semibold",
    "motion-safe:transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
  variants: {
    variant: {
      primary: "bg-[var(--color-text)] text-[var(--color-ink)] hover:bg-white",
      secondary: [
        "bg-[var(--color-panel)] text-[var(--color-text)]",
        "hover:bg-[var(--color-panel-hover)]",
      ],
      ghost: "text-[var(--color-text)] hover:bg-[var(--color-panel)]",
    },
  },
  defaultVariants: { variant: "primary" },
});

export interface ButtonProps
  extends
    Omit<ComponentProps<"button">, "class" | "className" | "disabled" | "aria-busy">,
    VariantProps<typeof button> {
  class?: string;
  disabled?: boolean;
  "aria-busy"?: boolean | "true" | "false";
}

interface ButtonLinkProps
  extends
    Omit<ComponentProps<"a">, "class" | "className" | "href" | "role">,
    VariantProps<typeof button> {
  class?: string;
  href: string;
}

export function ButtonLink(props: ButtonLinkProps) {
  const { variant, class: className, children, ...rest } = props;
  return (
    <a {...rest} class={button({ variant, class: className })}>
      {children}
    </a>
  );
}

/** Actions never submit implicitly; busy actions cannot activate twice. */
export function Button(props: ButtonProps) {
  const {
    variant,
    ref,
    class: className,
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
      class={button({ variant, class: className })}
    />
  );
}
