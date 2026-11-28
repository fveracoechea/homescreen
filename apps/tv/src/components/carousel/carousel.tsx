import type { ComponentProps } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { tv, type VariantProps } from "tailwind-variants";
import { Skeleton } from "../skeleton/skeleton";

export const carouselImageSizes = {
  wide: [
    "(min-width: 1536px) 25vw",
    "(min-width: 1024px) 33vw",
    "(min-width: 640px) 50vw",
    "100vw",
  ].join(", "),
  compact: [
    "(min-width: 1536px) 14vw",
    "(min-width: 1024px) 20vw",
    "(min-width: 640px) 33vw",
    "50vw",
  ].join(", "),
};

const carousel = tv({
  base: [
    "-mx-2 grid grid-flow-col list-none gap-5 overflow-x-auto px-2 py-6",
    "snap-x snap-mandatory scroll-px-2 [scrollbar-width:none]",
    "motion-safe:scroll-smooth",
    "[&::-webkit-scrollbar]:hidden",
  ],
  variants: {
    size: {
      pair: "auto-cols-[calc((100%-1.25rem)/2)]",
      seasons: "auto-cols-[100%] lg:auto-cols-[calc((100%-2.5rem)/3)]",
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
const scrollThumb = tv({
  base: [
    "pointer-events-none absolute bottom-0 left-0 h-1 rounded-full",
    "bg-[var(--color-border)] opacity-0",
    "group-focus-within:opacity-100 motion-safe:transition-opacity",
  ],
});

interface CarouselProps
  extends Omit<ComponentProps<"ol">, "class" | "className">, VariantProps<typeof carousel> {
  class?: string;
}
interface CarouselItemProps extends Omit<ComponentProps<"li">, "class" | "className"> {
  class?: string;
}

/** Native scrolling and snapping; callers compose semantic cards and focus targets. */
export function Carousel(props: CarouselProps) {
  const { size, class: className, ref, children, ...rest } = props;
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  useLayoutEffect(
    function observeNativeScrolling() {
      const rail = list.current;
      const indicator = thumb.current;
      const container = root.current;
      if (!rail || !indicator || !container) return;
      const elements = { rail, indicator, container };
      function measure() {
        const { rail, indicator, container } = elements;
        const range = rail.scrollWidth - rail.clientWidth;
        const width = (container.clientWidth * rail.clientWidth) / rail.scrollWidth;
        const progress = range > 0 ? Math.max(0, Math.min(1, rail.scrollLeft / range)) : 0;
        indicator.style.width = `${width}px`;
        indicator.style.transform = `translateX(${progress * (container.clientWidth - width)}px)`;
        indicator.hidden = range <= 0;
      }

      measure();
      const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
      observer?.observe(rail);
      rail.addEventListener("scroll", measure, { passive: true });
      return () => {
        observer?.disconnect();
        rail.removeEventListener("scroll", measure);
      };
    },
    [children],
  );
  return (
    <div ref={root} class="group relative min-w-0">
      <div ref={thumb} class={scrollThumb()} aria-hidden="true" />
      <ol
        {...rest}
        data-nav-wrap=""
        ref={(element) => {
          list.current = element;
          if (typeof ref === "function") ref(element);
          else if (ref) ref.current = element;
        }}
        class={carousel({ size, class: className })}
      >
        {children}
      </ol>
    </div>
  );
}

export function CarouselItem(props: CarouselItemProps) {
  const { class: className, ...rest } = props;
  return <li {...rest} class={item({ class: className })} />;
}

interface CarouselSkeletonProps {
  label: string;
  size: "wide" | "compact";
}

export function CarouselSkeleton(props: CarouselSkeletonProps) {
  const { label, size } = props;
  return (
    <output class="block" aria-busy="true">
      <span class="sr-only">Loading {label.toLowerCase()}…</span>
      <Carousel size={size} aria-hidden="true">
        {Array.from({ length: size === "wide" ? 4 : 7 }, (_, index) => (
          <CarouselItem key={index}>
            <Skeleton class={size === "wide" ? "aspect-video" : "aspect-[2/3]"} />
            <div class="space-y-1 px-1 pt-4">
              <Skeleton class="h-[2.6em] w-4/5 text-[length:var(--type-card-title)]" />
              <Skeleton
                class={["h-[1.35em] w-1/2", "text-[length:var(--type-card-subtitle)]"].join(" ")}
              />
            </div>
          </CarouselItem>
        ))}
      </Carousel>
    </output>
  );
}
