import { tv } from "tailwind-variants";

const skeleton = tv({
  base: ["rounded-[var(--radius-card)] bg-[var(--color-panel)]", "motion-safe:animate-pulse"],
});

interface SkeletonProps {
  class?: string;
}

export function Skeleton(props: SkeletonProps) {
  return <div aria-hidden="true" class={skeleton({ class: props.class })} />;
}
