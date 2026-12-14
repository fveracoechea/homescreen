import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { Result } from "effect";
import { Button } from "../../../components/button/button";
import { catalogByTarget } from "../catalog";
import { checkOptions, installationLabel } from "../checks";
import { favoritesFor } from "../store";
import { editFailureMessage } from "./edit-feedback";
import { hostErrorMessage } from "./host-feedback";
import type { TvAdapter } from "../host";
import type { Favorite } from "../policy";

interface TargetsProps {
  app: Favorite;
  adapter: TvAdapter;
}

export function Targets(props: TargetsProps) {
  const { app, adapter } = props;
  const catalog = catalogByTarget.get(app.appId);
  const [error, setError] = useState("");
  const checks = useQueries({
    queries: (catalog?.targets ?? []).map((target) => checkOptions(adapter, target.appId)),
  });
  if (!catalog || catalog.targets.length < 2) return null;
  return (
    <fieldset>
      <legend>{app.name} launch target</legend>
      {catalog.targets.map((target, index) => {
        const check = checks[index];
        return (
          <div key={target.appId}>
            <Button
              variant="secondary"
              aria-label={`Use ${target.appId} for ${app.name}`}
              aria-pressed={target.appId === app.appId}
              data-nav-id={JSON.stringify([catalog.appId, target.appId, "target"])}
              data-nav-row={`targets-${catalog.appId}`}
              onClick={() => {
                const result = favoritesFor(window).selectTarget(app.appId, target.appId);
                setError(Result.isFailure(result) ? editFailureMessage(result.failure) : "");
              }}
            >
              {target.appId}
            </Button>
            <span>{installationLabel({ adapter, check })}</span>
            {check?.isError && <p role="alert">{hostErrorMessage(check.error)}</p>}
          </div>
        );
      })}
      <Button
        size="small"
        variant="ghost"
        data-nav-id={JSON.stringify([catalog.appId, "retry-targets"])}
        data-nav-row={`targets-${catalog.appId}`}
        disabled={adapter.kind === "unsupported"}
        onClick={() => {
          Promise.allSettled(checks.map((check) => check.refetch())).catch(() => {});
        }}
      >
        Retry {app.name} targets
      </Button>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
