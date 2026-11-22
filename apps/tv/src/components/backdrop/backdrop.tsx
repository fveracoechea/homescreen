import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { MediaImage } from "../media-image/media-image";

const styles = tv({
  slots: {
    root: [
      "relative -mt-[var(--header-height)] overflow-hidden",
      "bg-[var(--color-ink)] pt-[var(--header-height)]",
    ],
    artwork: "absolute inset-y-0 right-0",
    image: "h-full w-auto max-w-none",
    shade: "absolute inset-0 bg-[image:var(--artwork-shade)]",
    fade: "absolute inset-0 bg-[image:var(--artwork-fade)]",
    content: "relative",
  },
});
const classes = styles();
interface BackdropProps {
  image: string | null;
  labelledBy: string;
  children: ComponentChildren;
  class?: string;
}

export function Backdrop(props: BackdropProps) {
  const { image, labelledBy, children, class: className } = props;
  return (
    <section class={classes.root({ class: className })} aria-labelledby={labelledBy}>
      {image && (
        <div class={classes.artwork()}>
          <MediaImage
            src={image}
            kind="backdrop"
            alt=""
            class={classes.image()}
            fetchpriority="high"
          />
          <div class={classes.shade()} />
        </div>
      )}
      <div class={classes.fade()} />
      <div class={classes.content()}>{children}</div>
    </section>
  );
}
