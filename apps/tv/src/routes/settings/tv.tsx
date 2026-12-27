import { createFileRoute } from "@tanstack/react-router";
import { Stack } from "../../components/layout/layout";
import { DefaultHome } from "../../modules/default-home/main";
import { TvSettings } from "../../modules/tv-settings/main";

export const Route = createFileRoute("/settings/tv")({ component: Tv });

function Tv() {
  return (
    <Stack space="section">
      <DefaultHome.UI.Settings />
      <TvSettings.UI.Settings />
    </Stack>
  );
}
