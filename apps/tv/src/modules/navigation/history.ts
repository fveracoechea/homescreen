import type { ParsedHistoryState, RouterHistory } from "@tanstack/history";

export function entryKey(state: ParsedHistoryState) {
  return state.__TSR_key;
}

export function entryPosition(state: ParsedHistoryState) {
  return state.__TSR_index;
}

export function trackTraversal(history: RouterHistory) {
  let traversalKey: string | undefined;
  history.subscribe(({ action, location }) => {
    traversalKey =
      action.type === "BACK" || action.type === "FORWARD" || action.type === "GO"
        ? entryKey(location.state)
        : undefined;
  });
  return (state: ParsedHistoryState) =>
    traversalKey !== undefined && entryKey(state) === traversalKey;
}
