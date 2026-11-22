import type { ComponentProps } from "preact";
import { tv, type VariantProps } from "tailwind-variants";
import { focusRing } from "../focus";

const button = tv({
  base: [
    focusRing,
    "inline-flex items-center justify-center",
    "gap-3 rounded-full border border-transparent",
    "font-semibold",
    "motion-safe:transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
  variants: {
    size: {
      regular: [
        "min-h-[var(--control-size)] px-6 py-3",
        "text-[length:var(--type-body)] leading-none",
      ],
      small: "min-h-11 px-5 py-2 text-[length:var(--type-caption)] leading-none",
    },
    variant: {
      primary: "bg-[var(--color-text)] text-[var(--color-ink)] hover:bg-white",
      secondary: [
        "bg-[var(--color-panel)] text-[var(--color-text)]",
        "hover:bg-[var(--color-panel-hover)]",
      ],
      ghost: "text-[var(--color-text)] hover:bg-[var(--color-panel)]",
    },
  },
  defaultVariants: { variant: "primary", size: "regular" },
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
  const { variant, size, class: className, children, ...rest } = props;
  return (
    <a {...rest} class={button({ variant, size, class: className })}>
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
      class={button({ variant, size, class: className })}
    />
  );
}
