import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useEffect, useRef, type MouseEvent } from "react";
import { Button } from "../../../components/button/button";
import { Stack } from "../../../components/layout/layout";
import { Section } from "../../../components/section/section";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { Text } from "../../../components/typography/typography";
import { allSettingsDestination, openAllSettings } from "../query-options/main";

const directions = [
  ["Picture", "All Settings → Picture"],
  ["Sound", "All Settings → Sound"],
  ["Bluetooth", "All Settings → Sound → Sound Out for Bluetooth audio"],
  ["Network", "Quick Settings → Network Settings"],
  ["Inputs", "Press Input on your LG remote to select a source."],
  ["AirPlay", "Hold Input to open Home Hub, then choose AirPlay."],
] as const;

function AllSettingsShortcut() {
  const { data: destination } = useSuspenseQuery(allSettingsDestination);
  return destination === "allSettings" && <OpenAllSettings />;
}

function OpenAllSettings() {
  const open = useMutation(openAllSettings);
  const launching = useRef(false);
  const returnTarget = useRef<HTMLButtonElement | null>(null);

  useEffect(function restoreFocusOnForegroundReturn() {
    function restoreFocus() {
      const target = returnTarget.current;
      if (!target || document.hidden) return;
      returnTarget.current = null;
      if (document.activeElement === document.body && target.isConnected)
        target.focus({ preventScroll: true });
    }

    document.addEventListener("visibilitychange", restoreFocus);
    window.addEventListener("focus", restoreFocus);
    return () => {
      document.removeEventListener("visibilitychange", restoreFocus);
      window.removeEventListener("focus", restoreFocus);
    };
  }, []);

  function activate(event: MouseEvent<HTMLButtonElement>) {
    if (launching.current) return;
    const button = event.currentTarget;
    button.focus({ preventScroll: true });
    launching.current = true;
    returnTarget.current = button;
    open
      .mutateAsync()
      .catch(() => {})
      .finally(() => {
        launching.current = false;
      });
  }

  return (
    <div>
      <Button
        variant="secondary"
        data-nav-id="open-all-settings"
        data-nav-row="tv-settings"
        onClick={activate}
        onBlur={(event) => {
          if (event.relatedTarget) returnTarget.current = null;
        }}
      >
        Open LG All Settings
      </Button>
      <output className="block">
        {open.isPending && "Opening LG All Settings…"}
        {open.isError && "Could not open LG All Settings. Hold Settings on your LG remote."}
      </output>
    </div>
  );
}

export function Settings() {
  return (
    <Section title="LG TV settings" headingId="tv-settings-heading">
      <Stack>
        <Suspense fallback={<Skeleton className="h-[var(--control-size)] w-72" />}>
          <AllSettingsShortcut />
        </Suspense>
        <Text as="p">
          Hold Settings on your LG remote to open All Settings. Press it briefly for Quick Settings.
        </Text>
        <dl className="settings-facts settings-directions">
          {directions.map(([panel, path]) => (
            <div key={panel}>
              <Text as="dt" size="label">
                {panel}
              </Text>
              <Text as="dd" tone="muted">
                {path}
              </Text>
            </div>
          ))}
        </dl>
      </Stack>
    </Section>
  );
}
