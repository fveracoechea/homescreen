import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { Effect, Stream } from "effect";
import { runtime, tvHost } from "../../../runtime";
import { TvHost, type HdmiInput } from "../../tv-host/main";

export const discoveredInputs = queryOptions({
  queryKey: ["hdmi-inputs", tvHost.scope],
  queryFn: ({ client, queryKey, signal }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const host = yield* TvHost;
        yield* host.inputs.pipe(
          Stream.runForEach((inputs) =>
            Effect.sync(() => {
              if (!signal.aborted) client.setQueryData(queryKey, inputs);
            }),
          ),
        );
        return client.getQueryData<readonly HdmiInput[]>(queryKey) ?? [];
      }),
      { signal },
    ),
  enabled: tvHost.kind !== "unsupported",
  networkMode: "always",
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export type Selection = { kind: "picker" } | { kind: "input"; input: HdmiInput };

interface InputSelection {
  selection: Selection;
  signal: AbortSignal;
}

export const selectInput = mutationOptions({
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
