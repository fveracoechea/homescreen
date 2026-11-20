import type { ComponentProps } from "preact";
import { tv, type VariantProps } from "tailwind-variants";

const carousel = tv({
  base: [
    "-mx-2 grid grid-flow-col list-none gap-5 overflow-x-auto px-2 py-3",
    "snap-x snap-mandatory scroll-px-2 [scrollbar-width:thin]",
  ],
  variants: {
    size: {
      wide: [
        "auto-cols-[100%] sm:auto-cols-[calc((100%-1.25rem)/2)]",
        "lg:auto-cols-[calc((100%-2.5rem)/3)]",
        "2xl:auto-cols-[calc((100%-3.75rem)/4)]",
      ],
      compact: [
        "auto-cols-[calc((100%-1.25rem)/2)]",
        "sm:auto-cols-[calc((100%-2.5rem)/3)]",
        "lg:auto-cols-[calc((100%-5rem)/5)]",
        "2xl:auto-cols-[calc((100%-7.5rem)/7)]",
      ],
    },
  },
  defaultVariants: { size: "wide" },
});
const item = tv({ base: "min-w-0 shrink-0 snap-start" });

interface CarouselProps
  extends Omit<ComponentProps<"ol">, "class" | "className">, VariantProps<typeof carousel> {
  class?: string;
}
interface CarouselItemProps extends Omit<ComponentProps<"li">, "class" | "className"> {
  class?: string;
}

/** Native scrolling and snapping; callers compose semantic cards and focus targets. */
export function Carousel(props: CarouselProps) {
  const { size, class: className, ...rest } = props;
  return <ol {...rest} class={carousel({ size, class: className })} />;
}

export function CarouselItem(props: CarouselItemProps) {
  const { class: className, ...rest } = props;
  return <li {...rest} class={item({ class: className })} />;
}
