import { createFileRoute } from "@tanstack/react-router";
import { Page, Stack } from "../components/layout/layout";
import { Section } from "../components/section/section";
import { Text } from "../components/typography/typography";
import { Discovery } from "../modules/discovery/main";
import { Launcher } from "../modules/launcher/main";

export const Route = createFileRoute("/settings")({ component: Settings });

function Settings() {
  return (
    <Page className="py-12">
      <Stack space="section">
        <Text as="h1" size="title">
          Settings
        </Text>
        <Launcher.UI.Favorites />
        <Section title="Credits" headingId="credits-heading">
          <Discovery.UI.Credits />
        </Section>
      </Stack>
    </Page>
  );
}
