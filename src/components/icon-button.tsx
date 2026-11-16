import type { JSX } from "preact";
import { Button, type ButtonProps } from "./button";

export type IconButtonProps = Omit<
  ButtonProps,
  "children" | "aria-label" | "aria-labelledby" | "dangerouslySetInnerHTML"
> & {
  label: string;
  icon: JSX.Element;
};

export function IconButton({ label, icon, ...props }: IconButtonProps) {
  return (
    <Button {...props} aria-label={label}>
      <span aria-hidden="true" class="mr-2 inline-flex">
        {icon}
      </span>
      <span>{label}</span>
    </Button>
  );
}
