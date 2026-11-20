import { Route, Router, useLocation } from "preact-iso";
import { Page, Stack } from "./components/layout";
import { Text } from "./components/typography";
import { Section } from "./components/section";
import { Icon } from "./components/icon";
import { focusRing } from "./components/focus";
import { tv } from "tailwind-variants";
import { HomeControl } from "./modules/home-control/main";
import { Discovery } from "./modules/discovery/main";
import { Movie } from "./modules/movie/main";
import { Tv } from "./modules/tv/main";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { routeHref } from "./lib/file-location";
import { useLayoutEffect } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import type { StatusScope } from "./modules/home-control/main";

const shell = tv({
  slots: {
    header: ["relative z-10 flex min-h-[var(--header-height)]", "items-center justify-center py-5"],
    nav: [
      "flex items-center gap-2 rounded-full p-2",
      "border border-[var(--color-border)] bg-[var(--color-ink)]",
      "shadow-lg",
    ],
    link: [
      focusRing,
      "flex min-h-[var(--control-size)] items-center justify-center gap-3",
      "rounded-full px-5 py-3 sm:min-w-40 sm:px-7",
      "text-[length:var(--type-body)] font-semibold text-[var(--color-muted)]",
      "hover:bg-[var(--color-panel)] hover:text-[var(--color-text)]",
      "aria-[current=page]:bg-[var(--color-text)]",
      "aria-[current=page]:text-[var(--color-ink)]",
      "motion-safe:transition-colors",
    ],
    screen: "py-12",
    footer: ["flex justify-center border-t border-[var(--color-panel)]", "pb-12 pt-8"],
  },
});
const classes = shell();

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

function Settings(props: AppProps) {
  const { statusScope } = props;
  return (
    <Page class={classes.screen()}>
      <Stack space="section">
        <HomeControl.UI.Settings scope={statusScope} />
        <Launcher.UI.Favorites />
        <Section title="Credits" headingId="credits-heading">
          <Discovery.UI.Credits />
        </Section>
      </Stack>
    </Page>
  );
}

function documentIsVisible() {
  return document.visibilityState !== "hidden";
}

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function prefetchStatus(
  scope: StatusScope | undefined,
  url: string,
  visible = documentIsVisible(),
) {
  scope?.prefetch(url, visible).catch(() => {});
}

interface AppProps {
  statusScope?: StatusScope | undefined;
}

export function App(props: AppProps) {
  const { statusScope } = props;
  const { url, path, query } = useLocation();
  const movieDetails = path.startsWith("/movies/");
  const visible = useSyncExternalStore(subscribeToVisibility, documentIsVisible);
  const prefetch = prefetchStatus.bind(null, statusScope);
  // Imperative Query prefetch covers initial/eager/search-only omissions without fetching during render.
  useLayoutEffect(
    function synchronizeStatusLocation() {
      prefetchStatus(statusScope, url, visible);
    },
    [statusScope, url, visible],
  );
  return (
    <Navigation.UI.Scope path={path} entryFocus={movieDetails ? "overview" : undefined}>
      <Page>
        <header class={classes.header()}>
          <nav aria-label="Screens" class={classes.nav()}>
            <a
              href={routeHref(
                Navigation.links.home({ returnTo: movieDetails ? query.returnTo : undefined }),
              )}
              data-nav-id="overview"
              data-nav-row="shell"
              data-nav-shell=""
              data-nav-action="overview"
              data-nav-fallback="shell"
              class={classes.link()}
              aria-current={path === "/" ? "page" : undefined}
            >
              <Icon name="home" /> Home
            </a>
            <a
              href={routeHref("/settings")}
              data-nav-id="settings"
              data-nav-row="shell"
              data-nav-shell=""
              data-nav-action="settings"
              class={classes.link()}
              aria-current={path === "/settings" ? "page" : undefined}
            >
              <Icon name="settings" /> Settings
            </a>
          </nav>
        </header>
      </Page>
      <main id="main">
        <Router onLoadStart={prefetch} onRouteChange={prefetch}>
          <Route path="/" component={Discovery.UI.Home} />
          <Route path="/movies/:id" component={Movie.UI.Film} />
          <Route path="/tv/:id" component={Tv.UI.Show} />
          <Route path="/favorites" component={FavoriteSettings} />
          <Route path="/settings" component={Settings} statusScope={statusScope} />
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
