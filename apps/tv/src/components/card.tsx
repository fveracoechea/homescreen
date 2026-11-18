import type { ComponentProps } from "preact";
import { tv } from "tailwind-variants";
import { focusRing } from "./focus";

const card = tv({
  base: ["rounded-[var(--radius-card)] bg-[var(--color-panel)]", "p-6"],
});
const cardButton = tv({
  base: [
    focusRing,
    "relative block w-full rounded-[var(--radius-card)]",
    "bg-[var(--color-panel)] text-left text-[var(--color-text)]",
    "motion-safe:transition-colors hover:bg-[var(--color-panel-hover)]",
    "aria-[pressed=true]:ring-2",
    "aria-[pressed=true]:ring-[var(--color-border)]",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
});

interface CardProps extends Omit<ComponentProps<"div">, "class" | "className"> {
  class?: string;
}
interface CardButtonProps extends Omit<ComponentProps<"button">, "class" | "className"> {
  class?: string;
}

export function Card(props: CardProps) {
  const { class: className, ...rest } = props;
  return <div {...rest} class={card({ class: className })} />;
}

/** A single focus target for an artwork or app tile, never nested controls. */
export function CardButton(props: CardButtonProps) {
  const { class: className, type = "button", ...rest } = props;
  return <button {...rest} type={type} class={cardButton({ class: className })} />;
}
