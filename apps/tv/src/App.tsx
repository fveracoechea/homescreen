import {
  Outlet,
  useRouteContext,
  useRouter,
  useRouterState,
  useSearch,
  type RouterState,
} from "@tanstack/react-router";
import type { ParsedHistoryState } from "@tanstack/history";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Cable, Compass } from "lucide-react";
import { Page } from "./components/layout/layout";
import { ButtonLink } from "./components/button/button";
import { Icon } from "./components/icon/icon";
import { segmentedControl } from "./components/segmented-control";
import { tv } from "tailwind-variants";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { browserOwnsClick, routeHref } from "./lib/file-history";
import { webosBack } from "./lib/remote-keys";
import type { DetailSearch } from "./routes/-detail";
import { settingsDestination } from "./routes/settings/-destinations";

const shell = tv({
  slots: {
    header: "relative z-10 flex min-h-[var(--header-height)] items-center py-5",
    footer: "flex justify-center pb-12 pt-8",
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

function selectActiveTabHref(state: RouterState) {
  const committed = selectCommittedLocation(state);
  if (committed.pathname === "/") return `/${committed.searchStr}`;
  if (committed.pathname === "/explore") return committed.href;
}

function activateTab(tab: HTMLAnchorElement | undefined | null) {
  tab?.focus({ preventScroll: true });
  tab?.click();
}

interface AdjacentTabInput {
  list: HTMLElement;
  target: EventTarget;
  step: number;
}

function adjacentTab(input: AdjacentTabInput) {
  const { list, target, step } = input;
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
  activateTab(adjacentTab({ list, target, step: key === "ArrowLeft" ? -1 : 1 }));
}

function selectReturnTo(search: DetailSearch) {
  return search.returnTo;
}

function DetailBack() {
  const returnTo = useSearch({ strict: false, select: selectReturnTo });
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

interface ScreenTabsProps {
  path: string;
}

function ScreenTabs(props: ScreenTabsProps) {
  const { path } = props;
  const activeHref = useRouterState({ select: selectActiveTabHref });
  const home = path === "/";
  const settings = settingsDestination(path) !== undefined;
  const explore = path === "/explore";
  const inputs = path === "/inputs";
  return (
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
          if (event.target === list) activateTab(adjacentTab({ list, target: list, step: 0 }));
        }}
      >
        <a
          href={routeHref((home && activeHref) || "/")}
          data-nav-id="overview"
          className={screenNav.item({ selected: home, class: screenLink })}
          aria-current={home ? "page" : undefined}
          tabIndex={-1}
        >
          <Icon name="home" className="size-5" /> Home
        </a>
        <a
          href={routeHref((explore && activeHref) || "/explore")}
          data-nav-id="explore"
          className={screenNav.item({ selected: explore, class: screenLink })}
          aria-current={explore ? "page" : undefined}
          tabIndex={-1}
        >
          <Compass className="size-5" aria-hidden="true" /> Explore
        </a>
        <a
          href={routeHref("/settings")}
          data-nav-id="settings"
          className={screenNav.item({ selected: settings, class: screenLink })}
          aria-current={settings ? "page" : undefined}
          tabIndex={-1}
        >
          <Icon name="settings" className="size-5" /> Settings
        </a>
        <a
          href={routeHref("/inputs")}
          data-nav-id="inputs"
          className={screenNav.item({ selected: inputs, class: screenLink })}
          aria-current={inputs ? "page" : undefined}
          tabIndex={-1}
        >
          <Cable className="size-5" aria-hidden="true" /> Inputs
        </a>
      </div>
    </nav>
  );
}

export function App() {
  const router = useRouter();
  const [homeRelaunches, setHomeRelaunches] = useState(0);
  useEffect(
    function subscribeToRemoteNavigation() {
      function relaunch() {
        if (router.history.location.href !== "/")
          router.navigate({ to: "/", search: {}, replace: true }).catch(() => {});
        setHomeRelaunches((count) => count + 1);
      }

      function back(event: globalThis.KeyboardEvent) {
        if (event.defaultPrevented || event.keyCode !== webosBack) return;
        event.preventDefault();
        if (event.repeat || router.history.location.pathname === "/") return;
        if (router.history.canGoBack()) router.history.back();
        else relaunch();
      }

      document.addEventListener("webOSRelaunch", relaunch);
      document.addEventListener("keydown", back, true);
      return () => {
        document.removeEventListener("webOSRelaunch", relaunch);
        document.removeEventListener("keydown", back, true);
      };
    },
    [router],
  );
  const isHistoryTraversal = useRouteContext({
    from: "__root__",
    select: selectTraversal,
  });

  function selectShellRoute(state: RouterState) {
    const committed = selectCommittedLocation(state);
    return {
      path: committed.pathname,
      historyTraversal: isHistoryTraversal(committed.state),
    };
  }

  const { path, historyTraversal } = useRouterState({
    select: selectShellRoute,
    structuralSharing: true,
  });
  const mediaDetails = path.startsWith("/movies/") || path.startsWith("/tv/");
  const home = path === "/";
  const settings = settingsDestination(path);
  const entryFocus = home ? homeEntryFocus : mediaDetails ? detailBack : settings;

  return (
    <Navigation.UI.Scope
      path={path}
      entryFocus={entryFocus}
      historyTraversal={historyTraversal}
      focusReset={home ? homeRelaunches : undefined}
    >
      <Page>
        <header
          data-slot="screen-header"
          className={classes.header({ class: mediaDetails ? "justify-start" : "justify-center" })}
        >
          {mediaDetails ? <DetailBack /> : <ScreenTabs path={path} />}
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
