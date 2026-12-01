import type { ComponentProps } from "react";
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
    "motion-safe:duration-100 motion-safe:ease-out",
    "motion-safe:hover:-translate-y-1 motion-safe:focus-visible:-translate-y-1",
    "hover:bg-[var(--color-panel-hover)] focus-visible:shadow-lg",
    "aria-[pressed=true]:ring-2",
    "aria-[pressed=true]:ring-[var(--color-border)]",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
});

interface CardProps extends Omit<ComponentProps<"div">, "className"> {
  className?: string;
}
interface CardButtonProps extends Omit<ComponentProps<"button">, "className"> {
  className?: string;
}
interface CardLinkProps extends Omit<ComponentProps<"a">, "className" | "href" | "role"> {
  className?: string;
  href: string;
}

export function Card(props: CardProps) {
  const { className, ...rest } = props;
  return <div {...rest} className={card({ class: className })} />;
}

/** A single focus target for an artwork or app tile, never nested controls. */
export function CardButton(props: CardButtonProps) {
  const { className, type = "button", ...rest } = props;
  return <button {...rest} type={type} className={cardButton({ class: className })} />;
}

export function CardLink(props: CardLinkProps) {
  const { className, children, ...rest } = props;
  return (
    <a {...rest} className={cardButton({ class: className })}>
      {children}
    </a>
  );
}
