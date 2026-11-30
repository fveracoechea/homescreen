import { toChildArray, type ComponentProps } from "preact";
import { RotateCcwIcon } from "lucide-preact";
import { tv, type VariantProps } from "tailwind-variants";
import { CardButton } from "../card/card";
import { Skeleton } from "../skeleton/skeleton";

export const carouselImageSizes = {
  wide: [
    "(min-width: 1536px) 25vw",
    "(min-width: 1024px) 33vw",
    "(min-width: 640px) 50vw",
    "100vw",
  ].join(", "),
  compact: [
    "(min-width: 1536px) 17vw",
    "(min-width: 1024px) 20vw",
    "(min-width: 640px) 33vw",
    "50vw",
  ].join(", "),
};

const carousel = tv({
  base: "carousel-track relative flex list-none py-6",
  variants: {
    size: {
      pair: "[--rail-columns:2]",
      seasons: "[--rail-columns:1] lg:[--rail-columns:3]",
      wide: "[--rail-columns:1] sm:[--rail-columns:2] lg:[--rail-columns:3] 2xl:[--rail-columns:4]",
      compact: [
        "[--rail-columns:2] sm:[--rail-columns:3]",
        "lg:[--rail-columns:5] 2xl:[--rail-columns:6]",
      ],
    },
  },
  defaultVariants: { size: "wide" },
});
const item = tv({ base: "min-w-0 shrink-0 basis-[var(--rail-card-width)]" });
const endCard = tv({
  base: [
    "grid h-full min-h-28 place-content-center gap-3 p-4 text-center leading-snug",
    "text-[length:var(--type-card-title)]",
  ],
});

interface CarouselProps
  extends Omit<ComponentProps<"ol">, "class" | "className">, VariantProps<typeof carousel> {
  class?: string;
  navigationRow?: string | undefined;
}
interface CarouselItemProps extends Omit<ComponentProps<"li">, "class" | "className"> {
  class?: string;
}

export function Carousel(props: CarouselProps) {
  const { size, class: className, ref, children, navigationRow, ...rest } = props;
  const cards = toChildArray(children);
  return (
    <div class="carousel-window">
      <ol
        {...rest}
        data-nav-carousel=""
        ref={ref ?? null}
        class={carousel({ size, class: className })}
      >
        {cards}
        {navigationRow && cards.length > 1 && (
          <CarouselItem>
            <CardButton
              class={endCard()}
              data-nav-id={`carousel-end:${navigationRow}`}
              data-nav-row={navigationRow}
              data-nav-rail-end=""
            >
              <RotateCcwIcon class="mx-auto size-6" aria-hidden="true" focusable="false" />
              <span class="font-semibold">End of list</span>
              <span class="text-[length:var(--type-caption)] text-[var(--color-muted)]">
                Back to first item
              </span>
            </CardButton>
          </CarouselItem>
        )}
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
        {Array.from({ length: size === "wide" ? 4 : 6 }, (_, index) => (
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
