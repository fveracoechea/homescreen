import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Result } from "effect";
import { Button } from "../../../components/button/button";
import { Form, Input } from "../../../components/form/form";
import { webosBack } from "../../../lib/remote-keys";
import type { InputShortcutProps } from "../../inputs/main";
import { PinnedApps } from "../pinned-apps/main";
import { shortcutId } from "../schemas";
import { editFailureMessage, preferenceWarnings } from "./edit-feedback";

export function InputShortcut(props: InputShortcutProps) {
  const { input, canPin } = props;
  const { inputId } = input;
  const store = PinnedApps.favoritesFor(window, false);
  const { favorites, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const pin = favorites.find((item) => "inputId" in item && item.inputId === inputId);
  const candidate = { inputId, name: input.label?.trim() || inputId };
  const name = pin?.name ?? candidate.name;
  const id = shortcutId(candidate);
  const [renaming, setRenaming] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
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
    setError("");
    if (pin) {
      setRenaming(!renaming);
      return;
    }
    const result = store.add(candidate);
    if (Result.isFailure(result)) {
      setError(editFailureMessage(result.failure));
      return;
    }
    setNotice(`${name} pinned to Home.`);
  }

  function complete(nextName?: string) {
    if (nextName !== undefined) {
      const result = store.renameInput({ inputId, name: nextName });
      if (Result.isFailure(result)) {
        setError(
          result.failure._tag === "InvalidFavorite"
            ? "Display name must be 1–80 characters without control characters."
            : editFailureMessage(result.failure),
        );
        return;
      }
      setNotice("HDMI shortcut renamed.");
    }
    setError("");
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
        aria-label={`${pin ? "Rename" : "Pin"} ${name}`}
        aria-expanded={pin ? renaming : undefined}
        disabled={!pin && !canPin}
        onClick={activate}
      >
        {pin ? `Rename ${name}` : "Pin to Home"}
      </Button>
      {pin && renaming && <RenameInput id={id} name={name} complete={complete} />}
      {error && <p role="alert">{error}</p>}
      <ShortcutNotice notice={notice} writeFailed={warning === "WriteFailed"} />
    </div>
  );
}

interface ShortcutNoticeProps {
  notice: string;
  writeFailed: boolean;
}

function ShortcutNotice(props: ShortcutNoticeProps) {
  const message = props.writeFailed ? preferenceWarnings.WriteFailed : props.notice;
  return message ? <output>{message}</output> : null;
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
