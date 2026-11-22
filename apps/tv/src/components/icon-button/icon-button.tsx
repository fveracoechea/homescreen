import type { JSX } from "preact";
import { Button, type ButtonProps } from "../button/button";
import { tv } from "tailwind-variants";

const iconButton = tv({
  base: ["w-[var(--control-size)] shrink-0 p-3"],
});

export interface IconButtonProps extends Omit<
  ButtonProps,
  "children" | "aria-label" | "aria-labelledby" | "dangerouslySetInnerHTML"
> {
  label: string;
  icon: JSX.Element;
}

/** A compact action with a required accessible name and decorative artwork. */
export function IconButton(props: IconButtonProps) {
  const { label, icon, class: className, ...otherProps } = props;
  return (
    <Button
      {...otherProps}
      class={iconButton({ class: className })}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true" class="inline-flex">
        {icon}
      </span>
      <span class="sr-only">{label}</span>
    </Button>
  );
}
