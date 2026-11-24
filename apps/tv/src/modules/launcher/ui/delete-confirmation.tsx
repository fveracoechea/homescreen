import { useLayoutEffect, useRef } from "preact/hooks";
import { Button } from "../../../components/button/button";
import { Card } from "../../../components/card/card";
import type { Favorite } from "../policy";

interface DeleteConfirmationProps {
  app: Favorite;
  complete(this: void, confirmed: boolean): void;
}

export function DeleteConfirmation(props: DeleteConfirmationProps) {
  const { app, complete } = props;
  const keep = useRef<HTMLButtonElement>(null);
  useLayoutEffect(function focusSafeDeletionAction() {
    keep.current?.focus();
  }, []);
  return (
    <Card>
      <fieldset aria-label={`Delete ${app.name}?`}>
        <p>Delete {app.name}? This removes the custom app and its favorite from Homescreen.</p>
        <p>The TV app itself is not uninstalled.</p>
        <Button
          ref={keep}
          variant="secondary"
          data-nav-id="keep-custom-app"
          data-nav-row="delete-custom-actions"
          onClick={() => complete(false)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            complete(false);
          }}
        >
          Keep app
        </Button>
        <Button
          data-nav-id="confirm-delete-custom-app"
          data-nav-row="delete-custom-actions"
          onClick={() => complete(true)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            complete(false);
          }}
        >
          Confirm delete
        </Button>
      </fieldset>
    </Card>
  );
}
