import type { ComponentProps, ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { focusRing } from "../focus";

const form = tv({
  base: "flex max-w-2xl flex-col gap-[var(--space-stack)]",
});
const field = tv({
  slots: {
    root: "flex flex-col gap-2 text-[length:var(--type-body)]",
    label: "font-medium",
    hint: "text-[length:var(--type-caption)] text-[var(--color-muted)]",
  },
});
const input = tv({
  base: [
    focusRing,
    "min-h-[var(--control-size)] w-full rounded-[var(--radius-control)]",
    "border border-[var(--color-border)] bg-[var(--color-ink)] px-4 py-3",
    "text-[length:var(--type-body)] text-[var(--color-text)]",
    "disabled:opacity-50 aria-[invalid=true]:border-[var(--color-error)]",
  ],
});
const styles = field();

interface FormProps extends Omit<ComponentProps<"form">, "class" | "className"> {
  class?: string;
}
interface InputProps extends Omit<
  ComponentProps<"input">,
  "class" | "className" | "role" | "type"
> {
  class?: string;
}

export function Form(props: FormProps) {
  const { class: className, ...rest } = props;
  return <form {...rest} class={form({ class: className })} />;
}

interface FieldProps {
  htmlFor: string;
  label: string;
  hint?: string;
  children: ComponentChildren;
}

/** Hint IDs are stable so native controls can reference them explicitly. */
export function Field(props: FieldProps) {
  const { htmlFor, label, hint, children } = props;
  return (
    <div class={styles.root()}>
      <label class={styles.label()} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${htmlFor}-hint`} class={styles.hint()}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** Text entry preserves native editing keys instead of remote focus movement. */
export function Input(props: InputProps) {
  const { class: className, ...rest } = props;
  return <input {...rest} type="text" class={input({ class: className })} />;
}
