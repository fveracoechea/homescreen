import { useQuery } from "@tanstack/preact-query";
import { Button } from "../../../components/button";
import type { StatusScope } from "../query";

function ResponseStatus({ data }: { data: Awaited<ReturnType<StatusScope["read"]>> }) {
  return data.availability === "available" ? (
    <>
      <p>Available</p>
      <p>{data.state}</p>
    </>
  ) : (
    <p>Unavailable</p>
  );
}

function ConfiguredStatus({ scope }: { scope: StatusScope }) {
  // Non-suspending reads keep the eager router and local navigation usable during failure.
  const status = useQuery({ ...scope.options, enabled: false });
  return (
    <>
      <h2>Configured synthetic entity</h2>
      <div aria-live="polite" aria-busy={status.isFetching}>
        {status.isPending && !status.isFetching && (
          <p>No current response. Refresh status to read again.</p>
        )}
        {status.isFetching && <p>{status.data ? "Refreshing status…" : "Loading status…"}</p>}
        {status.isError && (
          <p role="alert">
            {status.error.message === "Status access rejected"
              ? "Access rejected. The fixture credential or origin was denied."
              : "Status read failed. Check the isolated companion fixture, then refresh."}
          </p>
        )}
        {status.data && !status.isError && <ResponseStatus data={status.data} />}
      </div>
      <p>
        This is a synthetic entity response, not physical helper activity or action confirmation.
      </p>
      <Button
        aria-busy={status.isFetching}
        onClick={() => {
          status.refetch().catch(() => {});
        }}
      >
        Refresh status
      </Button>
    </>
  );
}

export function Settings({ scope }: { scope?: StatusScope | undefined }) {
  return (
    <section aria-labelledby="settings-title">
      <h1 id="settings-title">Companion settings</h1>
      {scope ? (
        <ConfiguredStatus key={scope.options.queryKey[1]} scope={scope} />
      ) : (
        <>
          <h2>Not configured</h2>
          <p>
            No status has been requested. This preview does not connect to Home Assistant or a TV
            helper.
          </p>
          <p>Companion setup is not available in this desktop preview.</p>
        </>
      )}
    </section>
  );
}
