import { Suspense } from "preact/compat";
import { useErrorBoundary } from "preact/hooks";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/preact-query";
import type { TvSource } from "../main";
import type { TvId } from "../../media-api/main";
import { title } from "../title";
import { Button } from "../../../components/button";

interface DetailsProps {
  source: TvSource;
  id: TvId;
}

function SelectedTitle(props: DetailsProps) {
  const { source, id } = props;
  const result = useSuspenseQuery(source.$.details({ id, select: title }));
  return (
    <div aria-busy={result.isFetching} class="space-y-3">
      <h2 class="text-2xl font-semibold">{result.data}</h2>
      {result.isFetching && <output class="block">Refreshing TV details</output>}
      {result.isRefetchError && (
        <output class="block">TV refresh failed. Showing saved details.</output>
      )}
      <Button
        disabled={result.isFetching}
        onClick={() => {
          result.refetch().catch(() => {});
        }}
      >
        Refresh TV details
      </Button>
    </div>
  );
}

function RecoverableDetails(props: DetailsProps) {
  const { source, id } = props;
  const boundary = useQueryErrorResetBoundary();
  const errors = useErrorBoundary();
  const error: unknown = errors[0];
  if (error)
    return (
      <div class="space-y-3">
        <p role="alert">TV details are unavailable</p>
        <Button
          onClick={() => {
            boundary.reset();
            errors[1]();
          }}
        >
          Retry TV details
        </Button>
      </div>
    );
  return (
    <Suspense fallback={<Skeleton />}>
      <SelectedTitle source={source} id={id} />
    </Suspense>
  );
}

function Skeleton() {
  return (
    <output aria-busy="true" class="block space-y-3">
      <span class="sr-only">Loading TV details</span>
      <div aria-hidden="true" class="h-8 w-64 rounded bg-slate-700" />
      <div aria-hidden="true" class="h-11 w-44 rounded bg-slate-700" />
    </output>
  );
}

export function Details(props: DetailsProps) {
  const { source, id } = props;
  return (
    <section aria-label="TV details" class="rounded border p-6">
      <QueryErrorResetBoundary>
        <RecoverableDetails key={id} source={source} id={id} />
      </QueryErrorResetBoundary>
    </section>
  );
}
