import type { JSX } from "preact";
import { Button, type ButtonProps } from "./button";

export interface IconButtonProps extends Omit<
  ButtonProps,
  "children" | "aria-label" | "aria-labelledby" | "dangerouslySetInnerHTML"
> {
  label: string;
  icon: JSX.Element;
}

export function IconButton(props: IconButtonProps) {
  const { label, icon, ...otherProps } = props;
  return (
    <Button {...otherProps} aria-label={label}>
      <span aria-hidden="true" class="mr-2 inline-flex">
        {icon}
      </span>
      <span>{label}</span>
    </Button>
  );
}
