import type { ParsedHistoryState, RouterHistory } from "@tanstack/history";

function entryKey(state: ParsedHistoryState) {
  return state.__TSR_key;
}

function entryPosition(state: ParsedHistoryState) {
  return state.__TSR_index;
}

function trackTraversal(history: RouterHistory) {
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

export const History = { entryKey, entryPosition, trackTraversal };
