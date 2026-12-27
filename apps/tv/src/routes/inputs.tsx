import { createFileRoute } from "@tanstack/react-router";
import { Page, Stack } from "../components/layout/layout";
import { Text } from "../components/typography/typography";
import { Inputs } from "../modules/inputs/main";

export const Route = createFileRoute("/inputs")({ component: InputsPage });

function InputsPage() {
  return (
    <Page className="py-12">
      <Stack>
        <Text as="h1" size="title">
          Inputs
        </Text>
        <Inputs.UI.View />
      </Stack>
    </Page>
  );
}
