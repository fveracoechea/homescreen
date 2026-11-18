import { Route, Router, useLocation } from "preact-iso";
import { Page, Stack } from "./components/layout";
import { Text } from "./components/typography";
import { Icon } from "./components/icon";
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
    header: [
      "relative z-10 flex min-h-[var(--header-height)]",
      "flex-wrap items-center justify-between gap-4 py-5",
    ],
    brand: "text-[length:var(--type-heading)] font-semibold tracking-tight",
    nav: ["flex items-center gap-2 rounded-[var(--radius-card)]", "bg-[var(--color-ink)] p-1.5"],
    link: [
      "flex min-h-[var(--control-size)] items-center gap-3",
      "rounded-[var(--radius-control)] px-5 py-3",
      "text-[length:var(--type-body)] text-[var(--color-muted)]",
      "hover:text-[var(--color-text)]",
      "aria-[current=page]:bg-[var(--color-panel)]",
      "aria-[current=page]:text-[var(--color-text)]",
    ],
    screen: "py-12",
    footer: "pb-8 text-[length:var(--type-caption)] text-[var(--color-muted)]",
  },
});
const classes = shell();

function FavoriteSettings() {
  return (
    <Page class={classes.screen()}>
      <Stack>
        <Text as="h1" size="title">
          Edit favorite apps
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
  const { url, path } = useLocation();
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
    <Navigation.UI.Scope path={path}>
      <Page>
        <header class={classes.header()}>
          <span class={classes.brand()}>
            homescreen<span aria-hidden="true">.</span>
          </span>
          <nav aria-label="Screens" class={classes.nav()}>
            <a
              href={routeHref("/")}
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
        <Discovery.UI.Credits />
        <footer class={classes.footer()}>Desktop preview. TV integration is not available.</footer>
      </Page>
    </Navigation.UI.Scope>
  );
}
