import { Route, Router, useLocation } from "preact-iso";
import { Page, Stack } from "./components/layout/layout";
import { Text } from "./components/typography/typography";
import { Section } from "./components/section/section";
import { Icon } from "./components/icon/icon";
import { segmentedControl } from "./components/segmented-control";
import { tv } from "tailwind-variants";
import { Discovery } from "./modules/discovery/main";
import { Movie } from "./modules/movie/main";
import { Tv } from "./modules/tv/main";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { routeHref } from "./lib/file-location";

const shell = tv({
  slots: {
    header: ["relative z-10 flex min-h-[var(--header-height)]", "items-center justify-center py-5"],
    screen: "py-12",
    footer: ["flex justify-center border-t border-[var(--color-panel)]", "pb-12 pt-8"],
  },
});
const classes = shell();
const screenNav = segmentedControl();
const screenLink = "flex min-h-11 items-center justify-center gap-2 sm:min-w-32";
const homeEntryFocus = { row: Launcher.appTileRow };

function FavoriteSettings() {
  return (
    <Page class={classes.screen()}>
      <Stack>
        <Text as="h1" size="title">
          Edit pinned apps
        </Text>
        <Launcher.UI.Favorites />
      </Stack>
    </Page>
  );
}

function NotFound() {
  return (
    <Page class={classes.screen()}>
      <Text as="h1" size="title">
        Screen not found
      </Text>
      <Text as="p">Use Home or Settings to continue.</Text>
    </Page>
  );
}

function Settings() {
  return (
    <Page class={classes.screen()}>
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

export function App() {
  const { path, query } = useLocation();
  const mediaDetails = path.startsWith("/movies/") || path.startsWith("/tv/");
  const home = path === "/";
  const settings = path === "/settings";
  const entryFocus = home ? homeEntryFocus : mediaDetails ? "overview" : undefined;
  return (
    <Navigation.UI.Scope path={path} entryFocus={entryFocus}>
      <Page>
        <header data-slot="screen-header" class={classes.header()}>
          <nav data-slot="screen-tabs" aria-label="Screens" class={screenNav.group()}>
            <a
              href={routeHref(
                Navigation.links.home({ returnTo: mediaDetails ? query.returnTo : undefined }),
              )}
              data-nav-id="overview"
              data-nav-row="shell"
              data-nav-shell=""
              data-nav-action="overview"
              data-nav-fallback="shell"
              class={screenNav.item({ selected: home, class: screenLink })}
              aria-current={home ? "page" : undefined}
            >
              <Icon name="home" class="size-5" /> Home
            </a>
            <a
              href={routeHref("/settings")}
              data-nav-id="settings"
              data-nav-row="shell"
              data-nav-shell=""
              data-nav-action="settings"
              class={screenNav.item({ selected: settings, class: screenLink })}
              aria-current={settings ? "page" : undefined}
            >
              <Icon name="settings" class="size-5" /> Settings
            </a>
          </nav>
        </header>
      </Page>
      <main id="main">
        <Router>
          <Route path="/" component={Discovery.UI.Home} />
          <Route path="/movies/:id" component={Movie.UI.Film} />
          <Route path="/tv/:id" component={Tv.UI.Show} />
          <Route path="/favorites" component={FavoriteSettings} />
          <Route path="/settings" component={Settings} />
          <Route default component={NotFound} />
        </Router>
      </main>
      <Page>
        <footer class={classes.footer()}>
          <Navigation.UI.BackToTop />
        </footer>
      </Page>
    </Navigation.UI.Scope>
  );
}
