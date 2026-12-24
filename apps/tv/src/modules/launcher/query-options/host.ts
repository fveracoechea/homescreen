import type { LaunchTarget } from "../../tv-host/main";

export interface TargetRequest {
  appId: string;
  signal: AbortSignal;
}

export interface TvAdapter {
  scope: string;
  kind: "native" | "demo" | "unsupported";
  check?(this: void, input: TargetRequest): Promise<"installed" | "missing">;
  launch?(this: void, input: LaunchTarget & { signal: AbortSignal }): Promise<void>;
}
