import type { ComponentProps } from "preact";
import { tv, type VariantProps } from "tailwind-variants";

const button = tv({
  base: [
    "inline-flex min-h-11 items-center justify-center",
    "rounded border px-4 py-2 font-medium",
    "focus-visible:outline focus-visible:outline-2",
    "focus-visible:outline-offset-4 focus-visible:outline-blue-700",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
  variants: {
    variant: {
      primary: "border-blue-800 bg-blue-800 text-white",
      secondary: "border-slate-500 bg-white text-slate-900",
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
