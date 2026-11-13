export type Phase = "idle" | "navigation" | "updates" | "dialogs";

export type Snapshot = {
  moves: number;
  updates: number;
  dialogs: number;
  revision: number;
  focused: string | null;
  dialogOpen: boolean;
  buttons: number;
  recommendations: number;
};

declare global {
  const __FRAMEWORK__: "react" | "preact";
  interface Window {
    prototype: {
      launcherReadyMs: number;
      ready: boolean;
      snapshot(): Snapshot;
      update(): void;
      run(
        phase: Phase,
        scale?: number,
      ): Promise<{
        elapsedMs: number;
        operations: number;
        latencyMs: number[];
        snapshot: Snapshot;
      }>;
    };
  }
}
