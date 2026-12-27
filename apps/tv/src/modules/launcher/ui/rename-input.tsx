import { useLayoutEffect, useRef } from "react";
import { Button } from "../../../components/button/button";
import { Form, Input } from "../../../components/form/form";

interface RenameInputProps {
  name: string;
  complete(this: void, name?: string): void;
}

export function RenameInput(props: RenameInputProps) {
  const { name, complete } = props;
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(function focusName() {
    field.current?.focus();
  }, []);
  return (
    <Form
      className="w-full"
      aria-label="Rename HDMI Favorite"
      onSubmit={(event) => {
        event.preventDefault();
        complete(field.current?.value);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        complete();
      }}
    >
      <Input
        ref={field}
        aria-label="Display name"
        defaultValue={name}
        maxLength={80}
        data-nav-id="hdmi-display-name"
        data-nav-row="hdmi-display-name"
        data-nav-vertical=""
      />
      <div>
        <Button type="submit" data-nav-id="save-hdmi-name" data-nav-row="hdmi-name-actions">
          Save name
        </Button>
        <Button
          variant="secondary"
          data-nav-id="cancel-hdmi-name"
          data-nav-row="hdmi-name-actions"
          onClick={() => complete()}
        >
          Cancel
        </Button>
      </div>
    </Form>
  );
}
