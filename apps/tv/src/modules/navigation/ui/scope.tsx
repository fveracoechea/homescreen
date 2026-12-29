import type { RouterHistory } from "@tanstack/history";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { ownFocus, type EntryFocus } from "./focus";

interface ScopeProps {
  path: string;
  entryKey?: string | undefined;
  history?: RouterHistory;
  entryFocus?: EntryFocus | undefined;
  historyTraversal?: boolean;
  focusReset?: number | undefined;
  className?: string;
  children: ReactNode;
}

export function Scope(props: ScopeProps) {
  const { path, entryKey, history, entryFocus, historyTraversal, focusReset, className, children } =
    props;
  const root = useRef<HTMLDivElement>(null);
  const owner = useRef<ReturnType<typeof ownFocus> | null>(null);
  const lastReset = useRef(0);
  useLayoutEffect(
    function subscribeToScopedFocus() {
      if (!root.current) return;
      const focus = ownFocus(root.current);
      const unsubscribe = history?.subscribe(focus.cancelRestore);
      owner.current = focus;
      return () => {
        unsubscribe?.();
        focus.dispose();
        owner.current = null;
      };
    },
    [history],
  );
  useLayoutEffect(
    function restoreCommittedRouteFocus() {
      if (focusReset !== undefined && focusReset !== lastReset.current) {
        lastReset.current = focusReset;
        owner.current?.resetFocus({ path, entryKey, entryFocus });
      } else owner.current?.route({ path, entryKey, entryFocus, historyTraversal });
    },
    [path, entryKey, entryFocus, historyTraversal, focusReset, history],
  );
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
