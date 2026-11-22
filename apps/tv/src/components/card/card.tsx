import type { ComponentProps } from "preact";
import { tv } from "tailwind-variants";
import { focusRing } from "../focus";

const card = tv({
  base: ["rounded-[var(--radius-card)] bg-[var(--color-panel)]", "p-6"],
});
const cardButton = tv({
  base: [
    focusRing,
    "relative block w-full scroll-mb-16 rounded-[var(--radius-card)]",
    "bg-[var(--color-panel)] text-left text-[var(--color-text)] leading-none",
    "motion-safe:transition-[transform,background-color,box-shadow,outline-color]",
    "motion-safe:duration-[220ms] motion-safe:ease-out",
    "motion-safe:hover:-translate-y-1 motion-safe:focus-visible:-translate-y-1",
    "hover:bg-[var(--color-panel-hover)] focus-visible:shadow-lg",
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
interface CardLinkProps extends Omit<ComponentProps<"a">, "class" | "className" | "href" | "role"> {
  class?: string;
  href: string;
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

export function CardLink(props: CardLinkProps) {
  const { class: className, children, ...rest } = props;
  return (
    <a {...rest} class={cardButton({ class: className })}>
      {children}
    </a>
  );
}
