import type { ComponentProps, ReactNode } from "react";
import { tv } from "tailwind-variants";
import { focusRing } from "../focus";
import { Text } from "../typography/typography";

const form = tv({
  base: "flex max-w-2xl flex-col gap-[var(--space-stack)]",
});
const field = tv({
  slots: {
    root: "flex flex-col gap-2 text-[length:var(--type-body)]",
    hint: "text-[length:var(--type-caption)] text-[var(--color-muted)]",
  },
});
const input = tv({
  base: [
    focusRing,
    "min-h-[var(--control-size)] w-full rounded-[var(--radius-control)] [--focus-offset:0px]",
    "border border-[var(--color-border)] bg-[var(--color-ink)] px-4 py-3",
    "text-[length:var(--type-body)] text-[var(--color-text)]",
    "disabled:opacity-50 aria-[invalid=true]:border-[var(--color-error)]",
  ],
});
const styles = field();

interface FormProps extends Omit<ComponentProps<"form">, "className"> {
  className?: string;
}
interface InputProps extends Omit<ComponentProps<"input">, "className" | "role" | "type"> {
  className?: string;
}

export function Form(props: FormProps) {
  const { className, ...rest } = props;
  return <form {...rest} className={form({ class: className })} />;
}

interface FieldProps {
  htmlFor: string;
  label: string;
  hint?: string;
  children: ReactNode;
}

/** Hint IDs are stable so native controls can reference them explicitly. */
export function Field(props: FieldProps) {
  const { htmlFor, label, hint, children } = props;
  return (
    <div className={styles.root()}>
      <label htmlFor={htmlFor}>
        <Text as="span" size="label" tone="muted">
          {label}
        </Text>
      </label>
      {children}
      {hint && (
        <p id={`${htmlFor}-hint`} className={styles.hint()}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** Text entry preserves native editing keys instead of remote focus movement. */
export function Input(props: InputProps) {
  const { className, ...rest } = props;
  return <input {...rest} type="text" className={input({ class: className })} />;
}
