import { tv } from "tailwind-variants";

const skeleton = tv({
  base: ["rounded-[var(--radius-card)] bg-[var(--color-panel)]", "motion-safe:animate-pulse"],
});

interface SkeletonProps {
  className?: string;
}

export function Skeleton(props: SkeletonProps) {
  const { className } = props;
  return <div aria-hidden="true" className={skeleton({ class: className })} />;
}
