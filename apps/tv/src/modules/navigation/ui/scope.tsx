import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { ownFocus, type EntryFocus } from "../focus";

interface ScopeProps {
  path: string;
  entryFocus?: EntryFocus | undefined;
  class?: string;
  children: ComponentChildren;
}

export function Scope(props: ScopeProps) {
  const { path, entryFocus, class: className, children } = props;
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
      owner.current?.route(path, entryFocus);
    },
    [path, entryFocus],
  );
  return (
    <div ref={root} class={className}>
      {children}
    </div>
  );
}
