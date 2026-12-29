import {
  Outlet,
  useRouteContext,
  useRouter,
  useRouterState,
  useSearch,
  type RouterState,
} from "@tanstack/react-router";
import type { ParsedHistoryState } from "@tanstack/history";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Cable, Compass } from "lucide-react";
import { Page } from "./components/layout/layout";
import { ButtonLink } from "./components/button/button";
import { Icon } from "./components/icon/icon";
import { tv } from "tailwind-variants";
import { Launcher } from "./modules/launcher/main";
import { Navigation } from "./modules/navigation/main";
import { browserOwnsClick, routeHref } from "./lib/file-history";
import { isDetailPath } from "./lib/detail-preview";
import { allowsNavigationMotion } from "./lib/navigation-motion";
import { webosBack } from "./lib/remote-keys";
import type { DetailSearch } from "./routes/-detail";

const shell = tv({
  slots: {
    header: "relative z-10 flex min-h-[var(--header-height)]",
    footer: "flex justify-center pb-12 pt-8",
  },
});
const classes = shell();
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

interface ScreenTabProps {
  id: string;
  href: string;
  label: string;
  selected: boolean;
  children: ReactNode;
}

function ScreenTab(props: ScreenTabProps) {
  const { id, href, label, selected, children } = props;

  return (
    <a
      href={routeHref(href)}
      data-nav-id={id}
      className="screen-tab"
      aria-current={selected ? "page" : undefined}
      tabIndex={-1}
    >
      {children}
      <span>{label}</span>
    </a>
  );
}

function ScreenTabs(props: ScreenTabsProps) {
  const { path } = props;
  const { exploreTab } = useRouter().options.context;
  const exploreTabHref = useSyncExternalStore(exploreTab.subscribe, exploreTab.getSnapshot);
  const activeHref = useRouterState({ select: selectActiveTabHref });
  const home = path === "/";
  const settings = Navigation.settings.destination(path) !== undefined;
  const explore = path === "/explore";
  const inputs = path === "/inputs";
  const activeIndex = [home, explore, settings, inputs].indexOf(true);
  return (
    <nav aria-label="Screens" className="screen-navigation">
      <div
        role="toolbar"
        aria-label="Screen tabs"
        data-slot={screenTabs}
        data-nav-id={screenTabs}
        data-nav-row="shell"
        data-nav-shell=""
        data-nav-fallback="shell"
        tabIndex={0}
        className="screen-tab-list"
        onKeyDown={moveScreenFocus}
        onClick={(event) => {
          const list = event.currentTarget;
          if (event.target === list) activateTab(adjacentTab({ list, target: list, step: 0 }));
        }}
      >
        <ScreenTab href={(home && activeHref) || "/"} id="overview" label="Home" selected={home}>
          <Icon name="home" />
        </ScreenTab>
        <ScreenTab
          href={(explore && activeHref) || exploreTabHref}
          id="explore"
          label="Explore"
          selected={explore}
        >
          <Compass aria-hidden="true" />
        </ScreenTab>
        <ScreenTab href="/settings" id="settings" label="Settings" selected={settings}>
          <Icon name="settings" />
        </ScreenTab>
        <ScreenTab href="/inputs" id="inputs" label="Inputs" selected={inputs}>
          <Cable aria-hidden="true" />
        </ScreenTab>
        <span
          aria-hidden="true"
          className="screen-tab-indicator"
          style={{
            opacity: activeIndex < 0 ? 0 : 1,
            transform: `translateX(${Math.max(0, activeIndex) * 100}%)`,
          }}
        />
      </div>
    </nav>
  );
}

export function App() {
  const router = useRouter();
  const main = useRef<HTMLElement>(null);
  const wasShowingDetails = useRef(false);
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
  const mediaDetails = isDetailPath(path);
  const home = path === "/";
  const settings = Navigation.settings.destination(path);
  const entryFocus = home ? homeEntryFocus : mediaDetails ? detailBack : settings;
  const gradient = settings !== undefined || path === "/inputs" || path === "/explore";
  const screen = settings ? "/settings" : home || gradient ? path : undefined;

  useLayoutEffect(
    function revealScreen() {
      const returningFromDetails = wasShowingDetails.current;
      wasShowingDetails.current = mediaDetails;
      if (!screen || (returningFromDetails && (screen === "/" || screen === "/explore"))) return;

      const content = main.current;
      if (typeof content?.animate !== "function") return;
      if (!allowsNavigationMotion(window)) return;

      const entrance = content.animate([{ opacity: 0.45 }, { opacity: 1 }], {
        duration: 220,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
      return () => entrance.finish();
    },
    [screen, mediaDetails],
  );

  return (
    <Navigation.UI.Scope
      path={path}
      entryFocus={entryFocus}
      historyTraversal={historyTraversal}
      focusReset={home ? homeRelaunches : undefined}
      className={gradient ? "screen-gradient" : ""}
    >
      <header
        data-slot="screen-header"
        className={classes.header({
          class: mediaDetails
            ? "items-end pb-[var(--space-tight)]"
            : "justify-center pb-[var(--screen-content-gap)]",
        })}
      >
        {mediaDetails ? (
          <Page>
            <DetailBack />
          </Page>
        ) : (
          <ScreenTabs path={path} />
        )}
      </header>
      <main id="main" ref={main}>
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
