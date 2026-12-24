import type { QueryState } from "@tanstack/react-query";

interface ReadState {
  state: Pick<QueryState, "status" | "fetchStatus">;
}

export const QueryPolicy = {
  liveRead: {
    networkMode: "always",
    staleTime: 120000,
    retry: false,
    refetchOnReconnect: (read: ReadState) => read.state.status === "error",
    refetchInterval: (read: ReadState) =>
      read.state.status === "error" && read.state.fetchStatus === "idle" ? 30000 : false,
  },
} as const;
