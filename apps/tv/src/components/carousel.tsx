import type { ComponentProps } from "preact";
import { tv } from "tailwind-variants";

const carousel = tv({
  base: [
    "-mx-2 flex list-none gap-5 overflow-x-auto px-2 py-3",
    "snap-x snap-mandatory scroll-px-2 [scrollbar-width:thin]",
  ],
});
const item = tv({ base: "shrink-0 snap-start" });

interface CarouselProps extends Omit<ComponentProps<"ol">, "class" | "className"> {
  class?: string;
}
interface CarouselItemProps extends Omit<ComponentProps<"li">, "class" | "className"> {
  class?: string;
}

/** Native scrolling and snapping; callers compose semantic cards and focus targets. */
export function Carousel(props: CarouselProps) {
  const { class: className, ...rest } = props;
  return <ol {...rest} class={carousel({ class: className })} />;
}

export function CarouselItem(props: CarouselItemProps) {
  const { class: className, ...rest } = props;
  return <li {...rest} class={item({ class: className })} />;
}
