import type { ComponentProps } from "react";
import { tv, type VariantProps } from "tailwind-variants";

const page = tv({
  base: ["mx-auto w-full max-w-[160rem] px-[var(--page-gutter)]"],
});
const stack = tv({
  base: "flex flex-col",
  variants: {
    space: {
      normal: "gap-[var(--space-stack)]",
      tight: "gap-[var(--space-tight)]",
      section: "gap-[var(--space-section)]",
    },
  },
  defaultVariants: { space: "normal" },
});
const inline = tv({
  base: "flex flex-wrap items-center gap-[var(--space-inline)]",
});
const rail = tv({
  base: [
    "-mx-2 flex list-none gap-5 overflow-x-auto px-2 py-3",
    "scroll-px-2 [scrollbar-width:thin]",
  ],
});

interface LayoutProps extends Omit<ComponentProps<"div">, "className"> {
  className?: string;
}
interface StackProps extends LayoutProps, VariantProps<typeof stack> {}
interface RailProps extends Omit<ComponentProps<"ol">, "className"> {
  className?: string;
}

/** Shared TV-safe content alignment; full-bleed artwork stays outside it. */
export function Page(props: LayoutProps) {
  const { className, ...rest } = props;
  return <div data-slot="page" {...rest} className={page({ class: className })} />;
}

export function Stack(props: StackProps) {
  const { space, className, ...rest } = props;
  return <div data-slot="stack" {...rest} className={stack({ space, class: className })} />;
}

export function Inline(props: LayoutProps) {
  const { className, ...rest } = props;
  return <div data-slot="inline" {...rest} className={inline({ class: className })} />;
}

export function Rail(props: RailProps) {
  const { className, ...rest } = props;
  return <ol data-slot="rail" {...rest} className={rail({ class: className })} />;
}
