import { type ReactNode, useLayoutEffect, useRef } from "react";
import { ownFocus, type EntryFocus } from "./focus";

interface ScopeProps {
  path: string;
  entryFocus?: EntryFocus | undefined;
  historyTraversal?: boolean;
  focusReset?: number | undefined;
  className?: string;
  children: ReactNode;
}

export function Scope(props: ScopeProps) {
  const { path, entryFocus, historyTraversal, focusReset, className, children } = props;
  const root = useRef<HTMLDivElement>(null);
  const owner = useRef<ReturnType<typeof ownFocus> | null>(null);
  const lastReset = useRef(0);
  useLayoutEffect(function subscribeToScopedFocus() {
    if (!root.current) return;
    owner.current = ownFocus(root.current);
    return () => {
      owner.current?.dispose();
      owner.current = null;
    };
  }, []);
  useLayoutEffect(
    function restoreCommittedRouteFocus() {
      if (focusReset !== undefined && focusReset !== lastReset.current) {
        lastReset.current = focusReset;
        owner.current?.resetFocus({ path, entryFocus });
      } else owner.current?.route({ path, entryFocus, historyTraversal });
    },
    [path, entryFocus, historyTraversal, focusReset],
  );
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
