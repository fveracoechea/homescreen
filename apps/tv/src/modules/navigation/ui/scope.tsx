import type { ParsedHistoryState, RouterHistory } from "@tanstack/history";
import {
  useRouteContext,
  useRouter,
  useRouterState,
  type RouterState,
} from "@tanstack/react-router";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { History } from "../history/main";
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

type RoutedScopeProps = Omit<ScopeProps, "path" | "entryKey" | "history" | "historyTraversal">;

interface TraversalContext {
  isHistoryTraversal(this: void, state: ParsedHistoryState): boolean;
}

function selectTraversal(context: TraversalContext) {
  return context.isHistoryTraversal;
}

export function RoutedScope(props: RoutedScopeProps) {
  const { history } = useRouter();
  const isHistoryTraversal = useRouteContext({ from: "__root__", select: selectTraversal });
  function selectCommittedEntry(state: RouterState) {
    const location = state.resolvedLocation ?? state.location;
    return {
      path: location.pathname,
      entryKey: History.entryKey(location.state),
      historyTraversal: isHistoryTraversal(location.state),
    };
  }

  const entry = useRouterState({ select: selectCommittedEntry, structuralSharing: true });
  return <Scope {...props} {...entry} history={history} />;
}
