import { type ReactNode, useLayoutEffect, useRef } from "react";
import { ownFocus, type EntryFocus } from "./focus";

interface ScopeProps {
  path: string;
  entryFocus?: EntryFocus | undefined;
  historyTraversal?: boolean;
  className?: string;
  children: ReactNode;
}

export function Scope(props: ScopeProps) {
  const { path, entryFocus, historyTraversal, className, children } = props;
  const root = useRef<HTMLDivElement>(null);
  const owner = useRef<ReturnType<typeof ownFocus> | null>(null);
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
      owner.current?.route({ path, entryFocus, historyTraversal });
    },
    [path, entryFocus, historyTraversal],
  );
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
