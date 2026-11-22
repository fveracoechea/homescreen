import { render } from "preact";
import { Account } from "../modules/account/main";
import { Lists } from "../modules/lists/main";
import { Movie } from "../modules/movie/main";
import { Page, Stack } from "../components/layout/layout";
import { Text } from "../components/typography/typography";

function LocalPreview() {
  return (
    <Page>
      <Stack space="section">
        <Text as="h1" size="title">
          Local media preview
        </Text>
        <Account.UI.Details />
        <Movie.UI.Favorites />
        <Lists.UI.Editor />
      </Stack>
    </Page>
  );
}

const root = document.getElementById("app");
if (!root) throw new Error("Missing preview root");
render(<LocalPreview />, root);
