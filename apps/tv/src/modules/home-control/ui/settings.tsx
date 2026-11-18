import { useQuery } from "@tanstack/preact-query";
import { IconButton } from "../../../components/icon-button";
import type { StatusScope } from "../query";

interface ResponseStatusProps {
  data: Awaited<ReturnType<StatusScope["read"]>>;
}

function ResponseStatus(props: ResponseStatusProps) {
  const { data } = props;
  return data.availability === "available" ? (
    <>
      <p>Available</p>
      <p>{data.state}</p>
    </>
  ) : (
    <p>Unavailable</p>
  );
}

interface ConfiguredStatusProps {
  scope: StatusScope;
}

function ConfiguredStatus(props: ConfiguredStatusProps) {
  const { scope } = props;
  // Non-suspending reads keep the eager router and local navigation usable during failure.
  const status = useQuery(scope.options);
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
              : "Status read failed. Check the isolated app server fixture, then refresh."}
          </p>
        )}
        {status.data && !status.isError && <ResponseStatus data={status.data} />}
      </div>
      <p>
        This is a synthetic entity response, not physical helper activity or action confirmation.
      </p>
      <IconButton
        data-nav-id="status-refresh"
        data-nav-row="status-refresh"
        data-nav-fallback="content"
        label="Refresh status"
        icon={
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            focusable="false"
          >
            <path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1" />
          </svg>
        }
        aria-busy={status.isFetching}
        onClick={() => {
          status.refetch().catch(() => {});
        }}
      />
    </>
  );
}

interface SettingsProps {
  scope?: StatusScope | undefined;
}

export function Settings(props: SettingsProps) {
  const { scope } = props;
  return (
    <section aria-labelledby="settings-title">
      <h1 id="settings-title">App server settings</h1>
      {scope ? (
        <ConfiguredStatus key={scope.options.queryKey[1]} scope={scope} />
      ) : (
        <>
          <h2>Not configured</h2>
          <p>
            No status has been requested. This preview does not connect to Home Assistant or a TV
            helper.
          </p>
          <p>App server setup is not available in this desktop preview.</p>
        </>
      )}
    </section>
  );
}
