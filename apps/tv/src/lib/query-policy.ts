import { MediaUnavailable } from "@homescreen/contracts/media/main";
import type { QueryState } from "@tanstack/react-query";

interface ReadState {
  state: Pick<QueryState<unknown, unknown>, "status" | "fetchStatus" | "error">;
}

function canRecover(read: ReadState) {
  const { state } = read;
  return state.status === "error" && state.error instanceof MediaUnavailable;
}

export const QueryPolicy = {
  liveRead: {
    networkMode: "always",
    staleTime: 120000,
    retry: false,
    refetchOnReconnect: canRecover,
    refetchOnWindowFocus: (read: ReadState) => read.state.status !== "error" || canRecover(read),
    refetchInterval: (read: ReadState) =>
      canRecover(read) && read.state.fetchStatus === "idle" ? 30000 : false,
  },
} as const;
