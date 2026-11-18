import { Suspense, useSyncExternalStore } from "preact/compat";
import { useErrorBoundary } from "preact/hooks";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/preact-query";
import type { AccountSource } from "../main";
import { username } from "../username";
import { Button } from "../../../components/button";

interface DetailsProps {
  source: AccountSource;
}

function AccountDetails(props: DetailsProps) {
  const { source } = props;
  const result = useSuspenseQuery(source.$.details({ select: username }));
  return (
    <div aria-busy={result.isFetching}>
      <h2 class="mb-4 text-2xl font-semibold">{result.data}</h2>
      {result.isRefetchError && <output>Account refresh failed. Showing saved details.</output>}
      <Button
        disabled={result.isFetching}
        onClick={() => {
          result.refetch().catch(() => {});
        }}
      >
        Refresh account details
      </Button>
    </div>
  );
}

function RecoverableDetails(props: DetailsProps) {
  const { source } = props;
  const boundary = useQueryErrorResetBoundary();
  const errors = useErrorBoundary();
  if (errors[0])
    return (
      <div>
        <p role="alert">Account details are unavailable</p>
        <Button
          onClick={() => {
            boundary.reset();
            errors[1]();
          }}
        >
          Retry account details
        </Button>
      </div>
    );
  return (
    <Suspense
      fallback={
        <output aria-busy="true">
          <span class="sr-only">Loading account details</span>
          <div aria-hidden="true" class="mb-4 h-8 w-48 rounded bg-slate-700" />
          <div aria-hidden="true" class="h-10 w-56 rounded bg-slate-700" />
        </output>
      }
    >
      <AccountDetails source={source} />
    </Suspense>
  );
}

export function Details(props: DetailsProps) {
  const { source } = props;
  const scope = useSyncExternalStore(source.session.subscribe, source.session.getSnapshot);
  return (
    <section aria-label="Account details" class="rounded border p-6">
      {source.session.isSignedIn() ? (
        <QueryErrorResetBoundary key={scope}>
          <RecoverableDetails source={source} />
        </QueryErrorResetBoundary>
      ) : (
        <p>No mock account is signed in</p>
      )}
    </section>
  );
}
