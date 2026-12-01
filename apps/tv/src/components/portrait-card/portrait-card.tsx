/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Readable static cards need TV remote focus without pretending to be actions. */
import type { ComponentProps } from "react";
import { tv } from "tailwind-variants";
import { Text } from "../typography/typography";
import { MediaImage } from "../media-image/media-image";

const styles = tv({
  slots: {
    card: [
      "group scroll-m-0 scroll-mb-16 rounded-[var(--radius-card)] pb-3",
      "focus-visible:outline-none",
    ],
    portrait: [
      "relative mb-4 flex aspect-[2/3] items-center justify-center",
      "overflow-hidden rounded-[var(--radius-card)] bg-[var(--color-panel)]",
      "group-focus-visible:outline",
      "group-focus-visible:outline-[length:var(--focus-width)]",
      "group-focus-visible:outline-offset-[var(--focus-offset)]",
      "group-focus-visible:outline-[var(--color-focus)]",
    ],
    photo: "absolute inset-0 h-full w-full object-cover",
    initials: "text-[length:var(--type-title)] text-[var(--color-muted)]",
  },
});
const classes = styles();
interface PortraitCardProps extends Omit<ComponentProps<"article">, "children" | "className"> {
  name: string;
  description: string;
  image: string | null;
}

export function PortraitCard(props: PortraitCardProps) {
  const { name, description, image, ...rest } = props;
  return (
    <article
      {...rest}
      tabIndex={0}
      className={classes.card()}
      aria-label={`${name}, ${description}`}
    >
      <div className={classes.portrait()} data-focus-ring="">
        <span className={classes.initials()} aria-hidden="true">
          {name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")}
        </span>
        {image && (
          <MediaImage
            className={classes.photo()}
            src={image}
            kind="portrait"
            alt=""
            loading="lazy"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        )}
      </div>
      <Text as="h3" size="body">
        {name}
      </Text>
      <Text as="p" size="caption" tone="muted">
        {description}
      </Text>
    </article>
  );
}
