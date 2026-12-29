import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Result } from "effect";
import { Button } from "../../../components/button/button";
import { Form, Input } from "../../../components/form/form";
import { webosBack } from "../../../lib/remote-keys";
import { HdmiDiscovery } from "../../hdmi-discovery/main";
import { Launcher } from "../../launcher/main";
import type { HdmiInput } from "../../tv-host/main";

interface InputShortcutProps {
  input: HdmiInput;
  name?: string | undefined;
  canPin: boolean;
}

function defaultShortcutName(input: HdmiInput) {
  return input.label?.trim() || input.inputId;
}

export function InputShortcut(props: InputShortcutProps) {
  const { input, name: pinnedName, canPin } = props;
  const { inputId } = input;
  const candidate = { inputId, name: defaultShortcutName(input) };
  const name = pinnedName ?? candidate.name;
  const id = Launcher.homeOrder.shortcutId(candidate);
  const store = Launcher.homeOrder.forWindow(window, false);
  const [renaming, setRenaming] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "notice"; text: string }>();
  const action = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useLayoutEffect(
    function restoreInputAction() {
      if (renaming || !restoreFocus.current) return;
      restoreFocus.current = false;
      action.current?.focus({ preventScroll: true });
    },
    [renaming],
  );

  function activate() {
    setFeedback(undefined);
    if (pinnedName !== undefined) {
      setRenaming(!renaming);
      return;
    }
    const current = HdmiDiscovery.resolveInput(inputId);
    if (!current) return;
    const currentName = defaultShortcutName(current);
    const result = store.add({ inputId, name: currentName });
    if (Result.isFailure(result)) {
      setFeedback({ kind: "error", text: Launcher.editFeedback.message(result.failure) });
      return;
    }
    setFeedback({ kind: "notice", text: `${currentName} pinned to Home.` });
  }

  function complete(nextName?: string) {
    if (nextName === undefined) {
      setFeedback(undefined);
    } else {
      const result = store.renameInput({ inputId, name: nextName });
      if (Result.isFailure(result)) {
        setFeedback({
          kind: "error",
          text:
            result.failure._tag === "InvalidFavorite"
              ? "Display name must be 1–80 characters without control characters."
              : Launcher.editFeedback.message(result.failure),
        });
        return;
      }
      setFeedback({ kind: "notice", text: "HDMI shortcut renamed." });
    }
    restoreFocus.current = true;
    setRenaming(false);
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button
        ref={action}
        variant="ghost"
        size="small"
        data-nav-id={JSON.stringify([id, "input-shortcut"])}
        data-nav-row={`input-${inputId}-shortcut`}
        aria-label={`${pinnedName === undefined ? "Pin" : "Rename"} ${name}`}
        aria-expanded={pinnedName === undefined ? undefined : renaming}
        disabled={pinnedName === undefined && !canPin}
        onClick={activate}
      >
        {pinnedName === undefined ? "Pin to Home" : `Rename ${name}`}
      </Button>
      {pinnedName !== undefined && renaming && (
        <RenameInput id={id} name={name} complete={complete} />
      )}
      {feedback?.kind === "error" && <p role="alert">{feedback.text}</p>}
      {feedback?.kind === "notice" && <output>{feedback.text}</output>}
    </div>
  );
}

interface RenameInputProps {
  id: string;
  name: string;
  complete(this: void, name?: string): void;
}

function RenameInput(props: RenameInputProps) {
  const { id, name, complete } = props;
  const field = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const cancel = useEffectEvent(() => complete());
  useLayoutEffect(function focusName() {
    field.current?.focus();
  }, []);
  useEffect(function handleRemoteBack() {
    function back(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key !== "Escape" && event.keyCode !== webosBack) return;
      if (!form.current?.contains(document.activeElement)) return;
      event.preventDefault();
      if (!event.repeat) cancel();
    }

    window.addEventListener("keydown", back, true);
    return () => window.removeEventListener("keydown", back, true);
  }, []);
  return (
    <Form
      ref={form}
      className="w-full"
      aria-label="Rename HDMI shortcut"
      onSubmit={(event) => {
        event.preventDefault();
        complete(field.current?.value);
      }}
    >
      <Input
        ref={field}
        aria-label="Display name"
        defaultValue={name}
        maxLength={80}
        data-nav-id={`${id}-display-name`}
        data-nav-row={`${id}-display-name`}
        data-nav-vertical=""
      />
      <div>
        <Button type="submit" data-nav-id={`${id}-save-name`} data-nav-row={`${id}-name-actions`}>
          Save name
        </Button>
        <Button
          variant="secondary"
          data-nav-id={`${id}-cancel-name`}
          data-nav-row={`${id}-name-actions`}
          onClick={() => complete()}
        >
          Cancel
        </Button>
      </div>
    </Form>
  );
}
