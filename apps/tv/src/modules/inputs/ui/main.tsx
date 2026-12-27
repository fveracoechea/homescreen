import { useMutation } from "@tanstack/react-query";
import { Cable } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { Button } from "../../../components/button/button";
import { Inline, Stack } from "../../../components/layout/layout";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { Text } from "../../../components/typography/typography";
import { tvHost } from "../../../runtime";
import { HdmiDiscovery } from "../../hdmi-discovery/main";
import { Launcher } from "../../launcher/main";
import { TvHostError, type HdmiInput } from "../../tv-host/main";
import { selectInput, type Selection } from "../query-options/main";
import { InputShortcut } from "./rename-input";

const pickerId = "inputs-native-picker";

function useSelectInput() {
  const request = useRef<AbortController | null>(null);
  const mutation = useMutation(selectInput);
  useEffect(function cancelPendingSelection() {
    return () => request.current?.abort();
  }, []);

  function select(selection: Selection) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    mutation
      .mutateAsync({ selection, signal: controller.signal })
      .catch(() => {})
      .finally(() => {
        request.current = null;
      });
  }

  return { mutation, select };
}

function label(input: HdmiInput) {
  return input.label || input.inputId;
}

function discoveryError(error: Error) {
  const reason = error instanceof TvHostError ? error.reason : undefined;
  if (reason === "HomeChooserApiUnsupported") return "Update Home Chooser to list HDMI inputs.";
  if (reason === "HomeChooserMissing") return "Install and open Home Chooser to list HDMI inputs.";
  if (reason === "TimedOut") return "The TV did not respond.";
  return "Try refreshing or use the TV input picker.";
}

function signalLabel(signal: HdmiInput["signal"]) {
  if (signal === undefined) return "Signal unknown";
  return signal ? "Signal detected" : "No signal";
}

function connectionLabel(connected: HdmiInput["connected"]) {
  if (connected === undefined) return "Connection unknown";
  return connected ? "Connected" : "Disconnected";
}

interface InputListProps {
  inputs: readonly HdmiInput[];
  fresh: boolean;
  isFresh(this: void): boolean;
  onSelect: (input: HdmiInput) => void;
}

function InputList(props: InputListProps) {
  const { inputs, fresh, isFresh, onSelect } = props;
  const native = tvHost.kind === "native";
  const store = Launcher.homeOrder.forWindow(window, !native);
  const { favorites, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const names = new Map(
    favorites.flatMap((item) => ("inputId" in item ? [[item.inputId, item.name] as const] : [])),
  );
  return (
    <>
      <ul className="flex max-w-4xl list-none flex-col gap-3">
        {inputs.map((input, index) => {
          const id = `input-${input.inputId}`;
          return (
            <li key={id} className="grid gap-2">
              <Button
                variant="secondary"
                className="w-full justify-start py-5 text-left"
                data-nav-id={id}
                data-nav-row={id}
                data-nav-item={id}
                data-nav-fallback={index === 0 ? "content" : undefined}
                aria-current={input.activate === true ? "true" : undefined}
                disabled={!fresh}
                onClick={() => onSelect(input)}
              >
                <Cable aria-hidden="true" className="size-7 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                  <span className="wrap-anywhere">{label(input)}</span>
                  <span className="flex flex-wrap gap-x-4 gap-y-2 text-[var(--color-muted)]">
                    <span>{connectionLabel(input.connected)}</span>
                    <span>{signalLabel(input.signal)}</span>
                    {input.activate === true && <span>In use</span>}
                    {input.activate === false && <span>Not in use</span>}
                  </span>
                </span>
              </Button>
              {native && (
                <InputShortcut
                  input={input}
                  name={names.get(input.inputId)}
                  canPin={fresh}
                  isFresh={isFresh}
                />
              )}
            </li>
          );
        })}
      </ul>
      {native && warning === "WriteFailed" && (
        <output>{Launcher.editFeedback.warnings.WriteFailed}</output>
      )}
    </>
  );
}

interface DiscoveryStatusProps {
  error: Error | undefined;
  inputs: readonly HdmiInput[] | undefined;
  fresh: boolean;
}

function DiscoveryStatus(props: DiscoveryStatusProps) {
  const { error, inputs, fresh } = props;
  if (tvHost.kind === "unsupported")
    return <Text as="p">HDMI discovery is available on a supported webOS TV.</Text>;
  if (error)
    return (
      <output>
        {inputs ? "Could not refresh HDMI inputs. " : "Could not list HDMI inputs. "}
        {discoveryError(error)}
      </output>
    );
  if (!inputs)
    return (
      <Stack space="tight" className="max-w-4xl">
        <output>Checking HDMI inputs…</output>
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </Stack>
    );
  if (!fresh) return <output>Refreshing HDMI inputs…</output>;
  if (inputs.length === 0) return <Text as="p">The TV reported no HDMI inputs.</Text>;
  return null;
}

export function View() {
  const { inputs, error, fresh, refresh, getSnapshot } = HdmiDiscovery.useDiscovery();
  const { mutation, select } = useSelectInput();
  const picker = useRef<HTMLButtonElement | null>(null);
  const lastFocused = useRef<HTMLElement | undefined>(undefined);
  const selection = mutation.variables?.selection;
  useLayoutEffect(
    function restoreInputFocus() {
      const button = lastFocused.current;
      if (
        button &&
        (document.activeElement === document.body || document.activeElement === button)
      ) {
        if (button.isConnected && !button.matches(":disabled"))
          button.focus({ preventScroll: true });
        else {
          picker.current?.focus({ preventScroll: true });
          lastFocused.current = undefined;
        }
      }
    },
    [inputs, fresh],
  );

  return (
    <Stack
      onFocusCapture={(event) => {
        lastFocused.current = event.currentTarget.querySelector<HTMLElement>(":focus") ?? undefined;
      }}
      onBlurCapture={(event) => {
        if (event.relatedTarget && event.relatedTarget !== document.body)
          lastFocused.current = undefined;
      }}
    >
      {tvHost.kind === "demo" && <Text as="p">Simulated HDMI inputs</Text>}
      <DiscoveryStatus error={error} inputs={inputs} fresh={fresh} />
      {inputs && (
        <InputList
          inputs={inputs}
          fresh={fresh}
          isFresh={() => getSnapshot().fresh}
          onSelect={({ inputId }) => {
            const current = getSnapshot();
            const input = current.fresh && current.inputs?.find((row) => row.inputId === inputId);
            if (input) select({ kind: "input", input });
          }}
        />
      )}
      {tvHost.kind === "native" && (
        <Inline>
          <Button
            ref={picker}
            variant="secondary"
            data-nav-id={pickerId}
            data-nav-row="inputs-actions"
            data-nav-fallback="content"
            onClick={() => select({ kind: "picker" })}
          >
            Open TV input picker
          </Button>
          <Button
            variant="ghost"
            data-nav-id="inputs-refresh"
            data-nav-row="inputs-actions"
            onClick={refresh}
          >
            Refresh inputs
          </Button>
        </Inline>
      )}
      <output>
        {mutation.isPending &&
          (selection?.kind === "picker" ? "Opening TV input picker…" : "Switching input…")}
        {mutation.isError &&
          (selection?.kind === "input"
            ? `Could not switch to ${label(selection.input)}. Try again or open the TV input picker.`
            : "Could not open the TV input picker. Press Input on your remote.")}
      </output>
    </Stack>
  );
}
