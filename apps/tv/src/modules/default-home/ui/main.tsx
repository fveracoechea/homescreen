import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Button } from "../../../components/button/button";
import { Stack } from "../../../components/layout/layout";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { tvHost } from "../../../runtime";
import { TvHostError, type HomeInfo } from "../../tv-host/main";
import { homeStatus, openHomeChooser } from "../query-options/main";

function statusFailure(error: Error) {
  if (error instanceof TvHostError) {
    if (error.reason === "HomeChooserMissing")
      return "Home Chooser is missing. Install and open it.";
    if (error.reason === "HomeChooserApiUnsupported")
      return "Update Home Chooser to use its launcher API.";
  }
  return "Could not read Home Chooser status. Reopen Settings to try again.";
}

interface PrerequisitesProps {
  info: HomeInfo;
}

function Prerequisites(props: PrerequisitesProps) {
  const { info } = props;
  const { apiVersion, root, permitted, isSelectedHome } = info;
  return (
    <>
      <dl className="settings-facts">
        <div>
          <Text as="dt" size="label" tone="muted">
            Home Chooser
          </Text>
          <Text as="dd">
            {apiVersion === undefined ? "API level unknown" : `API level ${apiVersion}`}
          </Text>
        </div>
        <div>
          <Text as="dt" size="label" tone="muted">
            Root service
          </Text>
          <Text as="dd">
            {root === undefined
              ? "Unknown"
              : root
                ? "Root service available"
                : "Root service unavailable"}
          </Text>
        </div>
        <div>
          <Text as="dt" size="label" tone="muted">
            Permission
          </Text>
          <Text as="dd">
            {permitted === undefined
              ? "Unknown"
              : permitted
                ? "Permission granted"
                : "Permission missing"}
          </Text>
        </div>
        <div>
          <Text as="dt" size="label" tone="muted">
            Homescreen
          </Text>
          <Text as="dd">
            {isSelectedHome === undefined
              ? "Selection unknown"
              : isSelectedHome
                ? "Selected as Default Home"
                : "Not selected"}
          </Text>
        </div>
      </dl>
      {(apiVersion ?? 0) < 1 && <Text as="p">Update Home Chooser to use its launcher API.</Text>}
      {root === false && <Text as="p">Open Home Chooser to finish its root service setup.</Text>}
      {root === true && permitted === false && (
        <Text as="p">Reinstall Homescreen after opening Home Chooser.</Text>
      )}
    </>
  );
}

export function Settings() {
  const { data, error, isPending, refetch } = useQuery(homeStatus);
  const open = useMutation(openHomeChooser);
  useEffect(
    function refreshStatusWhenReturning() {
      if (tvHost.kind !== "native") return;
      let wasHidden = document.hidden;
      function onVisibility() {
        const hidden = document.hidden;
        if (wasHidden && !hidden) refetch().catch(() => {});
        wasHidden = hidden;
      }

      document.addEventListener("visibilitychange", onVisibility);
      return () => document.removeEventListener("visibilitychange", onVisibility);
    },
    [refetch],
  );
  return (
    <Section title="Default Home" headingId="default-home-heading">
      <Stack space="tight">
        {tvHost.kind === "unsupported" && <Text as="p">Available on a supported webOS TV.</Text>}
        {tvHost.kind === "demo" && (
          <Text as="p" size="caption" tone="muted">
            Simulated Home Chooser status
          </Text>
        )}
        {tvHost.kind !== "unsupported" && isPending && <Text as="p">Checking Home Chooser…</Text>}
        {error && <output>{statusFailure(error)}</output>}
        {!error && data && <Prerequisites info={data} />}
        {tvHost.kind === "native" && (
          <div>
            <Button
              variant="secondary"
              data-nav-id="open-home-chooser"
              data-nav-row="default-home"
              aria-busy={open.isPending}
              onClick={() => open.mutate()}
            >
              Open Home Chooser
            </Button>
            {open.isError && (
              <output>Could not open Home Chooser. Check that it is installed.</output>
            )}
          </div>
        )}
      </Stack>
    </Section>
  );
}
