import { createFileRoute } from "@tanstack/react-router";
import { Page, Stack } from "../components/layout/layout";
import { Text } from "../components/typography/typography";
import { Launcher } from "../modules/launcher/main";

export const Route = createFileRoute("/favorites")({ component: FavoriteSettings });

function FavoriteSettings() {
  return (
    <Page className="py-12">
      <Stack>
        <Text as="h1" size="title">
          Edit pinned apps
        </Text>
        <Launcher.UI.Favorites />
      </Stack>
    </Page>
  );
}
