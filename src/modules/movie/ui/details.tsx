import { Suspense } from "preact/compat";
import { useErrorBoundary } from "preact/hooks";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/preact-query";
import type { MovieSource } from "../main";
import type { MovieId } from "../../media-api/main";
import { title } from "../title";
import { Button } from "../../../components/button";

interface DetailsProps {
  source: MovieSource;
  id: MovieId;
}

function SelectedTitle(props: DetailsProps) {
  const { source, id } = props;
  const result = useSuspenseQuery(source.$.details({ id, select: title }));
  return (
    <div aria-busy={result.isFetching}>
      <h2 class="text-2xl font-semibold">{result.data}</h2>
      {result.isFetching && <output>Refreshing movie details</output>}
      {result.isRefetchError && <output>Movie refresh failed. Showing saved details.</output>}
      <Button
        disabled={result.isFetching}
        onClick={() => {
          result.refetch().catch(() => {});
        }}
      >
        Refresh movie details
      </Button>
    </div>
  );
}

function RecoverableDetails(props: DetailsProps) {
  const { source, id } = props;
  const boundary = useQueryErrorResetBoundary();
  const errors = useErrorBoundary();
  const error: unknown = errors[0];
  if (error) {
    const cancelled = error instanceof Error && error.name === "AbortError";
    return (
      <div>
        <p role={cancelled ? "status" : "alert"}>
          {cancelled ? "Movie request cancelled" : "Movie details are unavailable"}
        </p>
        <Button
          onClick={() => {
            boundary.reset();
            errors[1]();
          }}
        >
          Retry movie details
        </Button>
      </div>
    );
  }
  return (
    <Suspense fallback={<Skeleton />}>
      <SelectedTitle source={source} id={id} />
    </Suspense>
  );
}

function Skeleton() {
  return (
    <output aria-busy="true">
      <span class="sr-only">Loading movie details</span>
      <div aria-hidden="true" class="h-8 w-64 rounded bg-slate-700" />
    </output>
  );
}

export function Details(props: DetailsProps) {
  const { source, id } = props;
  return (
    <section aria-label="Movie details" class="rounded border p-6">
      <QueryErrorResetBoundary>
        <RecoverableDetails key={id} source={source} id={id} />
      </QueryErrorResetBoundary>
    </section>
  );
}
