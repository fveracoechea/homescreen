import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";

const styles = tv({
  slots: {
    root: ["relative -mt-[var(--header-height)] overflow-hidden", "pt-[var(--header-height)]"],
    artwork: "absolute inset-0 h-full w-full object-cover object-[65%_center]",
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
}

export function Backdrop(props: BackdropProps) {
  const { image, labelledBy, children } = props;
  return (
    <section class={classes.root()} aria-labelledby={labelledBy}>
      {image && <img src={image} alt="" class={classes.artwork()} />}
      <div class={classes.shade()} />
      <div class={classes.fade()} />
      <div class={classes.content()}>{children}</div>
    </section>
  );
}
