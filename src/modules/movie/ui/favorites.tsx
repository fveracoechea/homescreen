import { Suspense, useSyncExternalStore } from "preact/compat";
import { useErrorBoundary, useState } from "preact/hooks";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/preact-query";
import type { MovieSource } from "../main";
import { favoriteTitles } from "../favorite-titles";
import { Button } from "../../../components/button";

interface FavoritesProps {
  source: MovieSource;
}
interface PageProps extends FavoritesProps {
  page: number;
}

function FavoritePage(props: PageProps) {
  const { source, page } = props;
  const result = useSuspenseQuery(source.$.favorites({ page, select: favoriteTitles }));
  return (
    <div aria-busy={result.isFetching}>
      {result.data.length ? (
        <p>{result.data.join(", ")}</p>
      ) : (
        <p>No favorite movies on this page</p>
      )}
      {result.isRefetchError && <output>Favorites refresh failed. Showing saved movies.</output>}
      <Button
        disabled={result.isFetching}
        onClick={() => {
          result.refetch().catch(() => {});
        }}
      >
        Refresh favorite movies
      </Button>
    </div>
  );
}

function RecoverablePage(props: PageProps) {
  const { source, page } = props;
  const boundary = useQueryErrorResetBoundary();
  const errors = useErrorBoundary();
  if (errors[0])
    return (
      <div>
        <p role="alert">Favorite movies are unavailable</p>
        <Button
          onClick={() => {
            boundary.reset();
            errors[1]();
          }}
        >
          Retry favorite movies
        </Button>
      </div>
    );
  return (
    <Suspense
      fallback={
        <output aria-busy="true">
          <span class="sr-only">Loading favorite movies</span>
          <div aria-hidden="true" class="h-24 rounded bg-slate-700" />
        </output>
      }
    >
      <FavoritePage source={source} page={page} />
    </Suspense>
  );
}

function SignedInFavorites(props: FavoritesProps) {
  const { source } = props;
  const [page, setPage] = useState(1);
  return (
    <>
      <div class="mb-4 flex items-center gap-4">
        <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous favorites page
        </Button>
        <span>Page {page}</span>
        <Button onClick={() => setPage(page + 1)}>Next favorites page</Button>
      </div>
      <QueryErrorResetBoundary>
        <RecoverablePage key={page} source={source} page={page} />
      </QueryErrorResetBoundary>
    </>
  );
}

export function Favorites(props: FavoritesProps) {
  const { source } = props;
  const scope = useSyncExternalStore(source.session.subscribe, source.session.getSnapshot);
  return (
    <section aria-label="Favorite movies" class="rounded border p-6">
      <h2 class="mb-4 text-2xl font-semibold">Favorite movies</h2>
      {source.session.isSignedIn() ? (
        <SignedInFavorites key={scope} source={source} />
      ) : (
        <p>No mock account is signed in</p>
      )}
    </section>
  );
}
