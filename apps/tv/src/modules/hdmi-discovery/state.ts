import { Data, Match } from "effect";
import type { HdmiInput } from "../tv-host/main";

type Inputs = readonly HdmiInput[];

export type DiscoveryState = Data.TaggedEnum<{
  Paused: { inputs: Inputs | undefined };
  Loading: { watchId: number };
  Refreshing: { watchId: number; inputs: Inputs };
  Ready: { watchId: number; inputs: Inputs };
  Failed: { inputs: Inputs | undefined; error: Error };
}>;

const State = Data.taggedEnum<DiscoveryState>();

export type DiscoveryEvent = Data.TaggedEnum<{
  Paused: {};
  WatchStarted: { watchId: number };
  SnapshotReceived: { watchId: number; inputs: Inputs };
  WatchFailed: { watchId: number; error: Error };
}>;

export const DiscoveryEvent = Data.taggedEnum<DiscoveryEvent>();

export const initialState = State.Paused({ inputs: undefined });

export function freshInputs(state: DiscoveryState) {
  return state._tag === "Ready" ? state.inputs : undefined;
}

export function transition(state: DiscoveryState, event: DiscoveryEvent): DiscoveryState {
  const inputs = "inputs" in state ? state.inputs : undefined;
  const watchId = "watchId" in state ? state.watchId : undefined;
  return Match.valueTags(event, {
    Paused: () => (state._tag === "Paused" ? state : State.Paused({ inputs })),
    WatchStarted: ({ watchId }) =>
      inputs === undefined ? State.Loading({ watchId }) : State.Refreshing({ watchId, inputs }),
    SnapshotReceived: (event) =>
      event.watchId === watchId ? State.Ready({ watchId, inputs: event.inputs }) : state,
    WatchFailed: (event) =>
      event.watchId === watchId ? State.Failed({ inputs, error: event.error }) : state,
  });
}
