import { createFileRoute } from "@tanstack/react-router";
import { Stack } from "../../components/layout/layout";
import { DefaultHome } from "../../modules/default-home/main";
import { TvSettings } from "../../modules/tv-settings/main";

export const Route = createFileRoute("/settings/tv")({
  loader: ({ context: { queryClient } }) => {
    const status = DefaultHome.queryOptions.status;
    if (status.enabled) queryClient.query(status).catch(() => {});
    queryClient.query(TvSettings.queryOptions.allSettingsDestination).catch(() => {});
  },
  component: Tv,
});

function Tv() {
  return (
    <Stack space="section">
      <DefaultHome.UI.Settings />
      <TvSettings.UI.Settings />
    </Stack>
  );
}
