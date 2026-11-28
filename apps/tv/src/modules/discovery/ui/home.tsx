import { tv } from "tailwind-variants";
import { NetworkFailure } from "../../../components/network-failure/network-failure";
import { Page, Stack } from "../../../components/layout/layout";
import { Launcher } from "../../launcher/main";
import { MediaCatalog } from "../../media-catalog/main";
import { Trending, TrailerCollection, PopularCollection } from "./collections";
import { Welcome } from "./welcome";

const home = tv({
  slots: {
    screen: "home-screen relative",
    wallpaper: "home-wallpaper pointer-events-none absolute",
    shelves: "relative pb-10",
  },
});
const classes = home();

export function Home() {
  const recovery = MediaCatalog.useDiscoveryRecovery();
  return (
    <div data-slot="home" class={classes.screen()}>
      <div data-slot="home-wallpaper" class={classes.wallpaper()} aria-hidden="true" />
      <Welcome />
      <Page data-slot="home-shelves" class={classes.shelves()}>
        <Stack space="section">
          <Launcher.UI.Apps />
          {recovery.unavailable && (
            <NetworkFailure
              title="Unable to load recommendations"
              onRetry={() => recovery.retry()}
              navId="retry-home"
            />
          )}
          <div hidden={recovery.unavailable}>
            <Stack space="section">
              <Trending />
              <TrailerCollection />
              <PopularCollection />
            </Stack>
          </div>
        </Stack>
      </Page>
    </div>
  );
}
