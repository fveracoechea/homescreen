import type { ComponentProps, ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Text } from "../typography/typography";

const section = tv({
  slots: {
    root: "min-w-0 space-y-[var(--space-inline)]",
    heading: "flex flex-wrap items-center justify-start gap-x-6 gap-y-4",
  },
});
const styles = section();

interface SectionProps extends Omit<ComponentProps<"section">, "title" | "class" | "className"> {
  class?: string;
  title: ComponentChildren;
  headingId: string;
  actions?: ComponentChildren;
}

export function Section(props: SectionProps) {
  const { title, headingId, actions, class: className, children, ...rest } = props;
  return (
    <section {...rest} aria-labelledby={headingId} class={styles.root({ class: className })}>
      <div class={styles.heading()}>
        <Text as="h2" size="heading" id={headingId}>
          {title}
        </Text>
        {actions}
      </div>
      {children}
    </section>
  );
}
