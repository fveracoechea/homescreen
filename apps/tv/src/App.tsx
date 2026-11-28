import { Route, Router, useLocation } from "preact-iso";
import { Page, Stack } from "./components/layout/layout";
import { Text } from "./components/typography/typography";
import { Section } from "./components/section/section";
import { Icon } from "./components/icon/icon";
import { focusRing } from "./components/focus";
import { tv } from "tailwind-variants";
import { Discovery } from "./modules/discovery/main";
import { Movie } from "./modules/movie/main";
import { Tv } from "./modules/tv/main";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { routeHref } from "./lib/file-location";
import { PrototypeFrame } from "./components/prototype/prototype";

const shell = tv({
  slots: {
    header: ["relative z-10 flex min-h-[var(--header-height)]", "items-center justify-center py-5"],
    nav: [
      "flex items-center gap-1 rounded-full p-1",
      "border border-[var(--color-border)] bg-[var(--color-ink)]",
      "shadow-lg",
    ],
    link: [
      focusRing,
      "flex min-h-11 items-center justify-center gap-2",
      "rounded-full px-4 py-2 sm:min-w-32 sm:px-5",
      "text-[length:var(--type-caption)] font-semibold text-[var(--color-muted)]",
      "leading-none",
      "hover:bg-[var(--color-panel)] hover:text-[var(--color-text)]",
      "aria-[current=page]:bg-[var(--color-text)]",
      "aria-[current=page]:text-[var(--color-ink)]",
      "aria-[current=page]:ring-inset aria-[current=page]:ring-2",
      "aria-[current=page]:ring-[var(--color-border)]",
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
  return (
    <PrototypeFrame>
      <AppContent />
    </PrototypeFrame>
  );
}

function AppContent() {
  const { path, query } = useLocation();
  const mediaDetails = path.startsWith("/movies/") || path.startsWith("/tv/");
  return (
    <Navigation.UI.Scope path={path} entryFocus={mediaDetails ? "overview" : undefined}>
      <Page>
        <header class={classes.header()}>
          <nav aria-label="Screens" class={classes.nav()}>
            <a
              href={routeHref(
                Navigation.links.home({ returnTo: mediaDetails ? query.returnTo : undefined }),
              )}
              data-nav-id="overview"
              data-nav-row="shell"
              data-nav-shell=""
              data-nav-action="overview"
              data-nav-fallback="shell"
              class={classes.link()}
              aria-current={path === "/" ? "page" : undefined}
            >
              <Icon name="home" class="size-5" /> Home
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
