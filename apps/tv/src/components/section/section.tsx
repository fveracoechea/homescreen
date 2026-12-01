import type { ComponentProps, ReactNode } from "react";
import { tv } from "tailwind-variants";
import { Text } from "../typography/typography";

const section = tv({
  slots: {
    root: "min-w-0",
    heading: "mb-3 flex flex-wrap items-center justify-start gap-x-6 gap-y-4",
  },
});
const styles = section();

interface SectionProps extends Omit<ComponentProps<"section">, "title" | "className"> {
  className?: string;
  title: ReactNode;
  headingId: string;
  actions?: ReactNode;
}

export function Section(props: SectionProps) {
  const { title, headingId, actions, className, children, ...rest } = props;
  return (
    <section {...rest} aria-labelledby={headingId} className={styles.root({ class: className })}>
      <div className={styles.heading()}>
        <Text as="h2" size="heading" id={headingId}>
          {title}
        </Text>
        {actions}
      </div>
      {children}
    </section>
  );
}
