import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Page } from "../../../components/layout/layout";
import { Backdrop } from "../../../components/backdrop/backdrop";
import { MediaImage } from "../../../components/media-image/media-image";
import type { PrototypeVariant } from "../../../components/prototype/prototype";

// Throwaway layouts; the original featured-title data and actions stay in Home.
const styles = tv({
  slots: {
    cinema: [
      "min-h-[clamp(36rem,70vh,52rem)]",
      "lg:[--artwork-shade:linear-gradient(90deg,#101621,transparent)]",
    ],
    cinemaCopy: [
      "flex min-h-[28rem] items-end pb-28 pt-20",
      "[&_h1]:text-[length:var(--type-display)]",
      "[&_h1]:leading-[1.05] [&_h1]:tracking-tight",
      "[&_a]:bg-[var(--color-text)] [&_a]:text-[var(--color-ink)]",
    ],
    split: [
      "grid items-center gap-10 pb-28 pt-8",
      "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
      "[&_h1]:text-[length:var(--type-display)] [&_h1]:leading-tight",
    ],
    splitImage: [
      "aspect-[16/9] w-full rounded-2xl object-cover",
      "border border-[var(--color-border)]",
    ],
    compact: [
      "mb-24 mt-6 grid overflow-hidden rounded-xl",
      "bg-[var(--color-panel)] md:grid-cols-[minmax(0,1fr)_22rem]",
      "[&_picture]:h-full [&_a]:bg-[var(--color-ink)]",
    ],
    compactCopy: "flex items-center p-8 lg:p-10 [&_h1]:leading-tight",
    compactImage: "h-full w-full object-cover",
  },
});
const classes = styles();

interface LayoutProps {
  image: string | null;
  children: ComponentChildren;
}

export function VariantA(props: LayoutProps) {
  const { image, children } = props;
  return (
    <Backdrop image={image} labelledBy="featured-title" class={classes.cinema()}>
      <Page class={classes.cinemaCopy()}>{children}</Page>
    </Backdrop>
  );
}

export function VariantB(props: LayoutProps) {
  const { image, children } = props;
  return (
    <Page>
      <section aria-labelledby="featured-title" class={classes.split()}>
        {children}
        {image && (
          <MediaImage
            src={image}
            kind="backdrop"
            alt=""
            loading="eager"
            class={classes.splitImage()}
          />
        )}
      </section>
    </Page>
  );
}

export function VariantC(props: LayoutProps) {
  const { image, children } = props;
  return (
    <Page>
      <section aria-labelledby="featured-title" class={classes.compact()}>
        <div class={classes.compactCopy()}>{children}</div>
        {image && (
          <MediaImage
            src={image}
            kind="backdrop"
            alt=""
            loading="eager"
            class={classes.compactImage()}
          />
        )}
      </section>
    </Page>
  );
}

interface PrototypeHighlightProps extends LayoutProps {
  variant: PrototypeVariant;
}

export function PrototypeHighlight(props: PrototypeHighlightProps) {
  const { variant, ...layout } = props;
  if (variant === "A") return <VariantA {...layout} />;
  if (variant === "B") return <VariantB {...layout} />;
  return <VariantC {...layout} />;
}
