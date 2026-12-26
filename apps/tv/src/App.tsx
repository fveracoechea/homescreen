import {
  Outlet,
  useRouteContext,
  useRouter,
  useRouterState,
  useSearch,
  type RouterState,
} from "@tanstack/react-router";
import type { ParsedHistoryState } from "@tanstack/history";
import type { KeyboardEvent } from "react";
import { Page } from "./components/layout/layout";
import { Compass } from "lucide-react";
import { Env } from "./env";
import { ButtonLink } from "./components/button/button";
import { Icon } from "./components/icon/icon";
import { segmentedControl } from "./components/segmented-control";
import { tv } from "tailwind-variants";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { browserOwnsClick, routeHref } from "./lib/file-history";

const shell = tv({
  slots: {
    header: "relative z-10 flex min-h-[var(--header-height)] items-center py-5",
    footer: ["flex justify-center border-t border-[var(--color-panel)]", "pb-12 pt-8"],
  },
});
const classes = shell();
const screenNav = segmentedControl();
const screenLink = "flex min-h-11 min-w-32 items-center justify-center gap-2";
const screenTabs = "screen-tabs";
const detailBack = "detail-back";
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

function activateTab(tab: HTMLAnchorElement | undefined | null) {
  tab?.focus({ preventScroll: true });
  tab?.click();
}

function adjacentTab(list: HTMLElement, target: EventTarget, step: number) {
  const tabs = Array.from(list.querySelectorAll<HTMLAnchorElement>("a"));
  const index = tabs.findIndex((tab) =>
    target === list ? tab.getAttribute("aria-current") === "page" : tab === target,
  );
  return index < 0 ? tabs[0] : (tabs[index + step] ?? tabs[index]);
}

function moveScreenFocus(event: KeyboardEvent<HTMLElement>) {
  if (
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;

  const { currentTarget: list, key, target } = event;
  if (target === list && (key === "Enter" || key === " ")) {
    event.preventDefault();
    list.click();
    return;
  }
  if (key !== "ArrowLeft" && key !== "ArrowRight") return;

  event.preventDefault();
  activateTab(adjacentTab(list, target, key === "ArrowLeft" ? -1 : 1));
}

interface DetailBackProps {
  returnTo: string | undefined;
}

function DetailBack(props: DetailBackProps) {
  const { returnTo } = props;
  const { history } = useRouter();
  return (
    <ButtonLink
      href={routeHref(Navigation.links.home({ returnTo }))}
      variant="ghost"
      size="small"
      className="text-[var(--color-muted)] focus:text-[var(--color-text)]"
      data-nav-id={detailBack}
      data-nav-row="shell"
      data-nav-shell=""
      data-nav-fallback="shell"
      onClick={(event) => {
        if (browserOwnsClick(event.nativeEvent) || !history.canGoBack()) return;
        event.preventDefault();
        history.back();
      }}
    >
      <Icon name="back" className="size-5" /> Go back
    </ButtonLink>
  );
}

export function App() {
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
  const explore = path === "/prototype/explore";
  const homeRoute = home ? `/${committed.searchStr}` : "/";
  const entryFocus = home ? homeEntryFocus : mediaDetails ? detailBack : undefined;

  return (
    <Navigation.UI.Scope path={path} entryFocus={entryFocus} historyTraversal={historyTraversal}>
      <Page>
        <header
          data-slot="screen-header"
          className={classes.header({ class: mediaDetails ? "justify-start" : "justify-center" })}
        >
          {mediaDetails ? (
            <DetailBack returnTo={returnTo} />
          ) : (
            <nav aria-label="Screens">
              <div
                role="toolbar"
                aria-label="Screen tabs"
                data-slot={screenTabs}
                data-nav-id={screenTabs}
                data-nav-row="shell"
                data-nav-shell=""
                data-nav-fallback="shell"
                tabIndex={0}
                className={screenNav.group()}
                onKeyDown={moveScreenFocus}
                onClick={(event) => {
                  const list = event.currentTarget;
                  if (event.target === list) activateTab(adjacentTab(list, list, 0));
                }}
              >
                <a
                  href={routeHref(homeRoute)}
                  data-nav-id="overview"
                  className={screenNav.item({ selected: home, class: screenLink })}
                  aria-current={home ? "page" : undefined}
                  tabIndex={-1}
                >
                  <Icon name="home" className="size-5" /> Home
                </a>
                {Env.exploreMedia && (
                  <a
                    href={routeHref(explore ? committed.href : "/prototype/explore")}
                    data-nav-id="explore"
                    className={screenNav.item({ selected: explore, class: screenLink })}
                    aria-current={explore ? "page" : undefined}
                    tabIndex={-1}
                  >
                    <Compass className="size-5" /> Explore
                  </a>
                )}
                <a
                  href={routeHref("/settings")}
                  data-nav-id="settings"
                  className={screenNav.item({ selected: settings, class: screenLink })}
                  aria-current={settings ? "page" : undefined}
                  tabIndex={-1}
                >
                  <Icon name="settings" className="size-5" /> Settings
                </a>
              </div>
            </nav>
          )}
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
