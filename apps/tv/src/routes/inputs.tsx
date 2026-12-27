import { createFileRoute } from "@tanstack/react-router";
import { ButtonLink } from "../components/button/button";
import { Page, Stack } from "../components/layout/layout";
import { Text } from "../components/typography/typography";
import { Inputs } from "../modules/inputs/main";
import { Launcher } from "../modules/launcher/main";
import { routeHref } from "../lib/file-history";

export const Route = createFileRoute("/inputs")({ component: InputsPage });

function InputsPage() {
  return (
    <Page className="py-12">
      <Stack>
        <Text as="h1" size="title">
          Inputs
        </Text>
        <Inputs.UI.View ShortcutActions={Launcher.UI.InputShortcut} />
        <div>
          <ButtonLink
            href={routeHref("/settings")}
            variant="secondary"
            data-nav-id="inputs-home-order"
            data-nav-row="inputs-home-order"
          >
            Edit Home order
          </ButtonLink>
        </div>
      </Stack>
    </Page>
  );
}
