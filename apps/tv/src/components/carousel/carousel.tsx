import { Children, type ComponentProps } from "react";
import { RotateCcwIcon } from "lucide-react";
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
const skeletonCard = tv({
  slots: {
    image: "",
    copy: "space-y-1 px-1 pt-4",
    title: "h-[2.6em] w-4/5 text-[length:var(--type-card-title)]",
    subtitle: "h-[1.35em] w-1/2 text-[length:var(--type-card-subtitle)]",
  },
  variants: {
    size: {
      wide: { image: "aspect-video" },
      compact: { image: "aspect-[2/3]" },
    },
  },
});

interface CarouselProps
  extends Omit<ComponentProps<"ol">, "className">, VariantProps<typeof carousel> {
  className?: string;
  navigationRow?: string | undefined;
}
interface CarouselItemProps extends Omit<ComponentProps<"li">, "className"> {
  className?: string;
}

export function Carousel(props: CarouselProps) {
  const { size, className, ref, children, navigationRow, ...rest } = props;
  const cards = Children.toArray(children);
  return (
    <div className="carousel-window">
      <ol
        {...rest}
        data-nav-carousel=""
        ref={ref ?? null}
        className={carousel({ size, class: className })}
      >
        {cards}
        {navigationRow && cards.length > 1 && (
          <CarouselItem>
            <CardButton
              className={endCard()}
              data-nav-id={`carousel-end:${navigationRow}`}
              data-nav-row={navigationRow}
              data-nav-rail-end=""
            >
              <RotateCcwIcon className="mx-auto size-6" aria-hidden="true" focusable="false" />
              <span className="font-semibold">End of list</span>
              <span className="text-[length:var(--type-caption)] text-[var(--color-muted)]">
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
  const { className, ...rest } = props;
  return <li {...rest} className={item({ class: className })} />;
}

interface CarouselSkeletonProps {
  label: string;
  size: "wide" | "compact";
}

export function CarouselSkeleton(props: CarouselSkeletonProps) {
  const { label, size } = props;
  const { image, copy, title, subtitle } = skeletonCard({ size });
  return (
    <output className="block" aria-busy="true">
      <span className="sr-only">Loading {label.toLowerCase()}…</span>
      <Carousel size={size} aria-hidden="true">
        {Array.from({ length: size === "wide" ? 4 : 6 }, (_, index) => (
          <CarouselItem key={index}>
            <Skeleton className={image()} />
            <div className={copy()}>
              <Skeleton className={title()} />
              <Skeleton className={subtitle()} />
            </div>
          </CarouselItem>
        ))}
      </Carousel>
    </output>
  );
}
