import type { ReactNode } from "react";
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
  children: ReactNode;
  className?: string;
}

export function Backdrop(props: BackdropProps) {
  const { image, labelledBy, children, className } = props;
  return (
    <section className={classes.root({ class: className })} aria-labelledby={labelledBy}>
      {image && (
        <div className={classes.artwork()}>
          <MediaImage
            src={image}
            kind="backdrop"
            alt=""
            className={classes.image()}
            fetchPriority="high"
          />
          <div className={classes.shade()} />
        </div>
      )}
      <div className={classes.fade()} />
      <div className={classes.content()}>{children}</div>
    </section>
  );
}
