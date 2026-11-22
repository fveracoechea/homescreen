export const focusTransition = [
  "motion-safe:transition-[outline-color,color,background-color,border-color]",
  "motion-safe:duration-[220ms] motion-safe:ease-out",
];

export const focusRing = [
  ...focusTransition,
  "hover:outline hover:outline-[length:var(--focus-width)]",
  "hover:outline-offset-[var(--focus-offset)]",
  "hover:outline-[var(--color-focus)]",
  "focus-visible:outline focus-visible:outline-[length:var(--focus-width)]",
  "focus-visible:outline-offset-[var(--focus-offset)]",
  "focus-visible:outline-[var(--color-focus)]",
];
