import { Suspense } from "preact/compat";
import { useSuspenseQuery } from "@tanstack/preact-query";
import type { MovieSource } from "../main";
import type { MovieId } from "../../media-api/main";
import { title } from "../title";

interface DetailsProps {
  source: MovieSource;
  id: MovieId;
}

function SelectedTitle(props: DetailsProps) {
  const { source, id } = props;
  const result = useSuspenseQuery(source.$.details({ id, select: title }));
  return <h2 class="text-2xl font-semibold">{result.data}</h2>;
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
      <Suspense fallback={<Skeleton />}>
        <SelectedTitle source={source} id={id} />
      </Suspense>
    </section>
  );
}
