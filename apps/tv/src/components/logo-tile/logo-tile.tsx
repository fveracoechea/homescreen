import type { ComponentProps } from "react";
import { tv } from "tailwind-variants";
import { CardButton } from "../card/card";

const frame = tv({
  base: [
    "relative grid grid-cols-1 place-items-center overflow-hidden",
    "rounded-[var(--radius-card)] border border-[var(--color-border)]",
    "bg-[var(--color-panel)] text-[var(--color-muted)]",
  ],
  variants: {
    size: { small: "size-24", large: "size-32" },
  },
});

export const logoTileImage = tv({
  base: "absolute inset-0 size-full bg-[var(--color-panel)] object-cover",
});

interface LogoTileSize {
  size: "small" | "large";
}

interface LogoTileButtonProps
  extends LogoTileSize, Omit<ComponentProps<typeof CardButton>, "className"> {
  as: "button";
}

interface LogoTileListItemProps extends LogoTileSize, Omit<ComponentProps<"li">, "className"> {
  as: "li";
}

export function LogoTile(props: LogoTileButtonProps | LogoTileListItemProps) {
  if (props.as === "button") {
    const { as: _as, size, ...button } = props;
    return <CardButton {...button} className={frame({ size })} />;
  }

  const { as: Element, size, ...item } = props;
  return <Element {...item} className={frame({ size })} />;
}
