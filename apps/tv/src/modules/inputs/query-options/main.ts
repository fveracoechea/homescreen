import { mutationOptions } from "@tanstack/react-query";
import { Effect } from "effect";
import { runtime } from "../../../runtime";
import { TvHost, type HdmiInput } from "../../tv-host/main";

export type Selection = { kind: "picker" } | { kind: "input"; input: HdmiInput };

interface InputSelection {
  selection: Selection;
  signal: AbortSignal;
}

export const selectInput = mutationOptions({
  mutationKey: ["select-input", "hdmi"],
  networkMode: "always",
  mutationFn: ({ selection, signal }: InputSelection) =>
    runtime.runPromise(
      Effect.flatMap(TvHost, (host) =>
        selection.kind === "picker"
          ? host.openInputPicker
          : host.launch({ appId: selection.input.id, params: selection.input.params }),
      ),
      { signal },
    ),
});
