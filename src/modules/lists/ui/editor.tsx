import { Suspense, useSyncExternalStore } from "preact/compat";
import { useErrorBoundary, useState } from "preact/hooks";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
  useMutation,
} from "@tanstack/preact-query";
import type { ListsSource } from "../main";
import type { ListId } from "../../media-api/main";
import { titles } from "../titles";
import { Button } from "../../../components/button";

interface EditorProps {
  source: ListsSource;
  id: ListId;
}
interface PageProps extends EditorProps {
  page: number;
}

function ListPage(props: PageProps) {
  const { source, id, page } = props;
  const read = useSuspenseQuery(source.$.details({ id, page, select: titles }));
  const add = useMutation(source.addItems({ id }));
  return (
    <div aria-busy={read.isFetching}>
      <p>{read.data.length ? read.data.join(", ") : "No items on this page"}</p>
      {read.isRefetchError && <output>List refresh failed. Showing saved items.</output>}
      <div class="my-4 flex gap-3">
        <Button
          disabled={read.isFetching}
          onClick={() => {
            read.refetch().catch(() => {});
          }}
        >
          Refresh list
        </Button>
        <Button
          disabled={add.isPending}
          aria-busy={add.isPending}
          onClick={() => add.mutate({ items: [{ media_type: "movie", media_id: 11 }] })}
        >
          Add mock movie
        </Button>
      </div>
      {add.isPending && <output>Adding item</output>}
      {add.isError && <p role="alert">List update failed. Saved items are unchanged.</p>}
      {add.isSuccess && <output>Items added</output>}
    </div>
  );
}

function RecoverableList(props: PageProps) {
  const { source, id, page } = props;
  const boundary = useQueryErrorResetBoundary();
  const errors = useErrorBoundary();
  if (errors[0])
    return (
      <div>
        <p role="alert">List is unavailable</p>
        <Button
          onClick={() => {
            boundary.reset();
            errors[1]();
          }}
        >
          Retry list
        </Button>
      </div>
    );
  return (
    <Suspense
      fallback={
        <output aria-busy="true">
          <span class="sr-only">Loading list</span>
          <div aria-hidden="true" class="h-24 rounded bg-slate-700" />
        </output>
      }
    >
      <ListPage source={source} id={id} page={page} />
    </Suspense>
  );
}

function SignedInList(props: EditorProps) {
  const { source, id } = props;
  const [page, setPage] = useState(1);
  return (
    <>
      <div class="mb-4 flex items-center gap-4">
        <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous list page
        </Button>
        <span>Page {page}</span>
        <Button onClick={() => setPage(page + 1)}>Next list page</Button>
      </div>
      <QueryErrorResetBoundary>
        <RecoverableList key={page} source={source} id={id} page={page} />
      </QueryErrorResetBoundary>
    </>
  );
}

export function Editor(props: EditorProps) {
  const { source, id } = props;
  const scope = useSyncExternalStore(source.session.subscribe, source.session.getSnapshot);
  return (
    <section aria-label="Mock list" class="rounded border p-6">
      <h2 class="mb-4 text-2xl font-semibold">Mock list</h2>
      {source.session.isSignedIn() ? (
        <SignedInList key={`${scope}:${id}`} source={source} id={id} />
      ) : (
        <p>No mock account is signed in</p>
      )}
    </section>
  );
}
