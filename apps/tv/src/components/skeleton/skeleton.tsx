import { tv } from "tailwind-variants";

const skeleton = tv({
  base: "rounded-[var(--radius-card)] bg-[var(--color-skeleton)]",
});

interface SkeletonProps {
  className?: string;
}

export function Skeleton(props: SkeletonProps) {
  const { className } = props;
  return <div aria-hidden="true" className={skeleton({ class: className })} />;
}
