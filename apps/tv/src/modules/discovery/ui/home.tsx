import { tv } from "tailwind-variants";
import { NetworkFailure } from "../../../components/network-failure/network-failure";
import { Page, Stack } from "../../../components/layout/layout";
import { Launcher } from "../../launcher/main";
import { MediaCatalog } from "../../media-catalog/main";
import type { HomeCategories } from "../categories";
import { Trending, TrailerCollection, PopularCollection } from "./collections";
import { Welcome } from "./welcome";
import { HomeWallpaper } from "./home-wallpaper";

const home = tv({
  slots: {
    screen: "home-screen relative",
    shelves: "relative pb-10",
  },
});
const classes = home();

interface HomeProps {
  categories: HomeCategories;
}

export function Home(props: HomeProps) {
  const { categories } = props;
  const recovery = MediaCatalog.useDiscoveryRecovery();
  return (
    <Stack data-slot="home" space="section" className={classes.screen()}>
      <HomeWallpaper />
      <Welcome />
      <Page data-slot="home-shelves" className={classes.shelves()}>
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
              <Trending category={categories.trending} />
              <TrailerCollection category={categories.trailers} />
              <PopularCollection category={categories.popular} />
            </Stack>
          </div>
        </Stack>
      </Page>
    </Stack>
  );
}
