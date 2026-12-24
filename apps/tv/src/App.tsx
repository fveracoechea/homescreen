import {
  Outlet,
  useRouteContext,
  useRouter,
  useRouterState,
  useSearch,
  type RouterState,
} from "@tanstack/react-router";
import type { ParsedHistoryState } from "@tanstack/history";
import { Page } from "./components/layout/layout";
import { Icon } from "./components/icon/icon";
import { segmentedControl } from "./components/segmented-control";
import { tv } from "tailwind-variants";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { routeHref } from "./lib/file-history";

const shell = tv({
  slots: {
    header: ["relative z-10 flex min-h-[var(--header-height)]", "items-center justify-center py-5"],
    footer: ["flex justify-center border-t border-[var(--color-panel)]", "pb-12 pt-8"],
  },
});
const classes = shell();
const screenNav = segmentedControl();
const screenLink =
  "flex min-h-11 items-center justify-center gap-2 focus:underline focus:underline-offset-4 sm:min-w-32";
const homeEntryFocus = { row: Launcher.appTileRow };

interface TraversalContext {
  readonly isHistoryTraversal: (state: ParsedHistoryState) => boolean;
}

function selectTraversal(context: TraversalContext) {
  return context.isHistoryTraversal;
}

function selectCommittedLocation(state: RouterState) {
  return state.resolvedLocation ?? state.location;
}

export function App() {
  const { history } = useRouter();
  const isHistoryTraversal = useRouteContext({
    from: "__root__",
    select: selectTraversal,
  });
  const committed = useRouterState({ select: selectCommittedLocation });
  const path = committed.pathname;
  const historyTraversal = isHistoryTraversal(committed.state);
  const { returnTo } = useSearch({ strict: false });
  const mediaDetails = path.startsWith("/movies/") || path.startsWith("/tv/");
  const home = path === "/";
  const settings = path === "/settings";
  const homeRoute = home
    ? `/${committed.searchStr}`
    : Navigation.links.home({ returnTo: mediaDetails ? returnTo : undefined });
  const entryFocus = home ? homeEntryFocus : mediaDetails ? "overview" : undefined;

  function activateScreen(target: HTMLElement, screen: "/" | "/settings", href: string) {
    if (Navigation.UI.activatesOnFocus(target) && history.location.pathname !== screen)
      history.push(href);
  }

  return (
    <Navigation.UI.Scope path={path} entryFocus={entryFocus} historyTraversal={historyTraversal}>
      <Page>
        <header data-slot="screen-header" className={classes.header()}>
          <nav
            data-slot="screen-tabs"
            aria-label="Screens"
            data-focus-ring=""
            className={screenNav.group()}
          >
            <a
              href={routeHref(homeRoute)}
              data-nav-id="overview"
              data-nav-row="shell"
              data-nav-shell=""
              data-nav-action="overview"
              data-nav-fallback="shell"
              className={screenNav.item({ selected: home, class: screenLink })}
              aria-current={home ? "page" : undefined}
              tabIndex={settings ? -1 : undefined}
              onFocus={(event) => activateScreen(event.currentTarget, "/", homeRoute)}
            >
              <Icon name="home" className="size-5" /> Home
            </a>
            <a
              href={routeHref("/settings")}
              data-nav-id="settings"
              data-nav-row="shell"
              data-nav-shell=""
              data-nav-action="settings"
              className={screenNav.item({ selected: settings, class: screenLink })}
              aria-current={settings ? "page" : undefined}
              tabIndex={home ? -1 : undefined}
              onFocus={(event) => activateScreen(event.currentTarget, "/settings", "/settings")}
            >
              <Icon name="settings" className="size-5" /> Settings
            </a>
          </nav>
        </header>
      </Page>
      <main id="main">
        <Outlet />
      </main>
      <Page>
        <footer className={classes.footer()}>
          <Navigation.UI.BackToTop />
        </footer>
      </Page>
    </Navigation.UI.Scope>
  );
}
