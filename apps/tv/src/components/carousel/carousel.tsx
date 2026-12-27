import { Children, type ComponentProps } from "react";
import { RotateCcwIcon } from "lucide-react";
import { tv, type VariantProps } from "tailwind-variants";
import { Skeleton } from "../skeleton/skeleton";

export const carouselImageSizes = {
  wide: "25vw",
  compact: "17vw",
};

const fixedTrack = [
  "[--rail-card-width:min(100%,var(--rail-fixed-card-width))]",
  "[--rail-gap:var(--rail-fixed-gap)]",
  "[--rail-step:calc(min(100%_-_2_*_var(--rail-padding),var(--rail-fixed-card-width))_+_var(--rail-gap))]",
];

const carousel = tv({
  slots: {
    window: "carousel-window",
    track: "carousel-track tile-collection relative flex list-none py-6",
  },
  variants: {
    size: {
      seasons: { track: "[--rail-columns:3]" },
      wide: { track: "[--rail-columns:4]" },
      compact: { track: "[--rail-columns:6]" },
      apps: {
        track: [
          ...fixedTrack,
          "[--rail-fixed-card-width:theme(spacing.32)]",
          "[--rail-fixed-gap:theme(spacing.4)]",
        ],
      },
      trailers: {
        window: "[--rail-inset:2rem]",
        track: fixedTrack,
      },
    },
  },
  defaultVariants: { size: "wide" },
});
const item = tv({ base: "min-w-0 shrink-0 basis-[var(--rail-card-width)]" });
const endCard = tv({
  base: [
    "grid h-full min-h-28 w-full cursor-pointer place-content-center gap-2 p-4 text-center",
    "rounded-[var(--radius-card)] text-[length:var(--type-caption)] text-[var(--color-muted)] hover:text-[var(--color-text)]",
  ],
  variants: {
    size: {
      apps: "aspect-square h-auto min-h-0 gap-1 p-1 leading-tight",
    },
  },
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
      compact: {
        image: "aspect-[2/3] bg-[var(--color-panel-hover)]",
        copy: "h-[var(--poster-copy-height,auto)]",
      },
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
  const classes = carousel({ size });
  return (
    <div className={classes.window()}>
      <ol
        {...rest}
        data-nav-carousel=""
        ref={ref ?? null}
        className={classes.track({ class: className })}
      >
        {cards}
        {navigationRow && cards.length > 1 && (
          <CarouselItem>
            <button
              type="button"
              tabIndex={-1}
              className={endCard({ size: size === "apps" ? size : undefined })}
              data-nav-id={`carousel-end:${navigationRow}`}
              data-nav-row={navigationRow}
              data-nav-rail-end=""
            >
              <RotateCcwIcon className="mx-auto size-7" aria-hidden="true" focusable="false" />
              <span>Back to start</span>
            </button>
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

export function TileSkeleton(props: Pick<CarouselSkeletonProps, "size">) {
  const { size } = props;
  const { image, copy, title, subtitle } = skeletonCard({ size });
  return (
    <>
      <Skeleton className={image()} />
      <div className={copy()}>
        <Skeleton className={title()} />
        <Skeleton className={subtitle()} />
      </div>
    </>
  );
}

export function CarouselSkeleton(props: CarouselSkeletonProps) {
  const { label, size } = props;
  return (
    <output className="block" aria-busy="true">
      <span className="sr-only">Loading {label.toLowerCase()}…</span>
      <Carousel size={size} aria-hidden="true">
        {Array.from({ length: size === "wide" ? 4 : 6 }, (_, index) => (
          <CarouselItem key={index}>
            <TileSkeleton size={size} />
          </CarouselItem>
        ))}
      </Carousel>
    </output>
  );
}
