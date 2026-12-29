import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "../../../components/button/button";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { LogoTile, logoTileImage } from "../../../components/logo-tile/logo-tile";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { PinnedApps, type CatalogApp, type InventoryState } from "../pinned-apps/main";
import { tvHost } from "../../../runtime";
import { Checks, useAppChecks } from "./checks";
import { scopeFor, type TvAdapter } from "../query-options/main";
import { useLaunch } from "./use-launch";
import { shortcutId, type Favorite, type HdmiFavorite, type Shortcut } from "../schemas";
import { HdmiDiscovery, type HomeInputTarget } from "../../hdmi-discovery/main";
import type { HdmiInput } from "../../tv-host/main";
import { AppLogo } from "./app-logo";
import { preferenceWarnings } from "./edit-feedback";
import { hostErrorMessage } from "./host-feedback";

const notice = "min-h-[1.5em] text-[length:var(--type-caption)]";
export const appTileRow = "app-tiles";

interface AppsProps {
  adapter?: TvAdapter;
}

export function Apps(props: AppsProps) {
  const { adapter = tvHost } = props;
  return (
    <Checks key={scopeFor(adapter)} adapter={adapter}>
      <AppTiles adapter={adapter} />
    </Checks>
  );
}

interface AppTilesProps {
  adapter: TvAdapter;
}

interface CatalogNoticeProps {
  inventory: InventoryState;
  showCatalog: boolean;
}

function CatalogNotice(props: CatalogNoticeProps) {
  const { inventory, showCatalog } = props;
  if (inventory.availability === "stale") {
    return <p>TV apps could not be refreshed. Showing the last available list.</p>;
  }
  const unavailable =
    inventory.availability === "error" ||
    inventory.availability === "denied" ||
    inventory.availability === "timeout";
  if (inventory.availability === "available" || (!showCatalog && !unavailable)) return null;
  return <p>{PinnedApps.inventory.note(inventory)}</p>;
}

function emptyRow(hasHiddenApps: boolean, noLaunchableApps: boolean) {
  if (hasHiddenApps) return "All apps in this row are hidden. Show them in Settings.";
  if (noLaunchableApps) return "No launchable TV apps were found.";
  return "No pinned apps. Choose apps in Settings.";
}

interface EmptyAppsProps {
  inventory: InventoryState;
  showCatalog: boolean;
  hasHiddenApps: boolean;
  hasMissingApps: boolean;
}

function EmptyApps(props: EmptyAppsProps) {
  const { inventory, showCatalog, hasHiddenApps, hasMissingApps } = props;
  if (showCatalog && inventory.availability === "loading") {
    return (
      <Carousel size="apps" aria-hidden="true">
        {[0, 1, 2, 3].map((slot) => (
          <CarouselItem key={slot}>
            <Skeleton className="aspect-square" />
          </CarouselItem>
        ))}
      </Carousel>
    );
  }
  const noLaunchableApps =
    hasMissingApps || (showCatalog && inventory.availability === "available");
  return <p>{emptyRow(hasHiddenApps, noLaunchableApps)}</p>;
}

type LauncherTile = Favorite | HdmiFavorite;

function useAppAvailability(
  adapter: TvAdapter,
  apps: readonly LauncherTile[],
  installedIds: ReadonlySet<string> | undefined,
) {
  const checks = useAppChecks(
    adapter,
    installedIds ? [] : apps.flatMap((app) => ("appId" in app ? [app.appId] : [])),
  );
  const available = apps.filter((app) => {
    if ("inputId" in app) return true;
    if (installedIds) return installedIds.has(app.appId);
    return checks.get(app.appId)?.data !== "missing";
  });
  return { available, checks };
}

function AppTiles(props: AppTilesProps) {
  const { adapter } = props;
  const store = PinnedApps.favoritesFor(window, adapter.kind === "demo");
  const { favorites, preview, visibility, warning } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  const inventory = PinnedApps.useInventory(adapter);
  const native = adapter === tvHost && adapter.kind === "native";
  const catalog = native && "apps" in inventory ? inventory.apps : [];
  const showCatalog = adapter.kind === "native" && preview;
  const launchTargetFor = useLaunchTargets({ adapter, favorites });
  const isHidden = PinnedApps.visibility.hiddenBy(visibility);
  const source = showCatalog ? catalog.filter(PinnedApps.visibility.inCatalog) : favorites;
  const apps = source.filter((app) => "inputId" in app || !isHidden(app.appId, !showCatalog));
  const byId = new Map(catalog.map((app) => [app.appId, app]));
  const installedIds = native && "installedIds" in inventory ? inventory.installedIds : undefined;
  const { available, checks } = useAppAvailability(adapter, apps, installedIds);
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(function focusDiscoveredApps() {
    if (!showCatalog || document.activeElement !== document.body) return;
    section.current
      ?.querySelector<HTMLButtonElement>(`button[data-nav-row="${appTileRow}"]:enabled`)
      ?.focus({ preventScroll: true });
  });
  return (
    <section ref={section} aria-label="Your Apps" className="min-w-0">
      {available.length ? (
        <Carousel
          size="apps"
          aria-label="Your Apps"
          navigationRow={adapter.kind === "unsupported" ? undefined : appTileRow}
        >
          {available.map((app) => {
            const id = shortcutId(app);
            return (
              <AppTile
                key={id}
                id={id}
                name={app.name}
                metadata={"appId" in app ? byId.get(id) : undefined}
                target={launchTargetFor(app)}
                adapter={adapter}
                check={checks.get(id)}
              />
            );
          })}
        </Carousel>
      ) : (
        <EmptyApps
          inventory={inventory}
          showCatalog={showCatalog}
          hasHiddenApps={apps.length === 0 && source.length > 0}
          hasMissingApps={apps.length > 0}
        />
      )}
      {native && <CatalogNotice inventory={inventory} showCatalog={showCatalog} />}
      {adapter.kind === "unsupported" && <p>App launching is unavailable on this device.</p>}
      {warning && <output className={notice}>{preferenceWarnings[warning]}</output>}
    </section>
  );
}

interface TileTarget {
  appId: string;
  params?: HdmiInput["params"];
  unavailable?: string;
  input?: HdmiInput;
}

interface LaunchTargetsInput {
  adapter: TvAdapter;
  favorites: readonly Shortcut[];
}

function useLaunchTargets(input: LaunchTargetsInput) {
  const { adapter, favorites } = input;
  const homeTargetFor = HdmiDiscovery.useHomeTargets(
    adapter === tvHost && favorites.some((item) => "inputId" in item),
  );
  return (shortcut: LauncherTile) =>
    "appId" in shortcut ? shortcut : inputLaunchTarget(homeTargetFor(shortcut.inputId));
}

function inputLaunchTarget(target: HomeInputTarget): TileTarget {
  if (target.status === "unavailable") return { appId: "", unavailable: "HDMI input unavailable" };
  const { input: hdmi } = target;
  if (target.status === "disconnected")
    return { appId: hdmi.id, unavailable: "HDMI input disconnected" };
  return { appId: hdmi.id, params: hdmi.params, input: hdmi };
}

interface AppTileProps {
  id: string;
  name: string;
  metadata: CatalogApp | undefined;
  target: TileTarget;
  adapter: TvAdapter;
  check: AppCheck;
}

type AppCheck = ReturnType<ReturnType<typeof useAppChecks>["get"]>;

function AppTile(props: AppTileProps) {
  const { id, name, adapter, metadata, target, check } = props;
  const tile = useRef<HTMLButtonElement>(null);
  const simulated = adapter.kind === "demo";
  const supported = adapter.kind !== "unsupported";
  const { mutation: launch, start } = useLaunch(adapter, target.appId);
  return (
    <CarouselItem className="break-words">
      <LogoTile
        as="button"
        size="large"
        ref={tile}
        aria-label={`${simulated ? "Preview" : "Open"} ${name}`}
        title={name}
        disabled={!supported}
        aria-disabled={Boolean(target.unavailable)}
        aria-busy={launch.isPending}
        data-nav-id={JSON.stringify([id, "preview"])}
        data-nav-row={appTileRow}
        data-nav-item={id}
        data-nav-action="preview"
        data-nav-fallback="content"
        onClick={
          target.unavailable
            ? undefined
            : () => {
                if (target.input && !HdmiDiscovery.canOpenHomeTarget(target.input)) return;
                start(target.params);
              }
        }
      >
        <AppLogo
          appId={id}
          fallback={name}
          native={metadata}
          imageClassName={logoTileImage({ class: metadata ? undefined : "object-contain" })}
        />
      </LogoTile>
      {!check && metadata?.classification === "unknown" && (
        <p className={notice}>Installation classification unknown</p>
      )}
      {target.unavailable && <output>{target.unavailable}</output>}
      <CheckFeedback check={check}>
        {!simulated && (
          <Button
            size="small"
            variant="ghost"
            data-nav-id={JSON.stringify([id, "retry-check"])}
            data-nav-row="app-checks"
            data-nav-item={id}
            data-nav-action="retry-check"
            onClick={() => {
              tile.current?.focus({ preventScroll: true });
              check?.refetch().catch(() => {});
            }}
          >
            Retry {name} check
          </Button>
        )}
      </CheckFeedback>
      {launch.isError && <p role="alert">{hostErrorMessage(launch.error)}</p>}
    </CarouselItem>
  );
}

interface CheckFeedbackProps {
  check: AppCheck;
  children: ReactNode;
}

function CheckFeedback(props: CheckFeedbackProps) {
  const { check, children } = props;
  if (!check?.isError) return null;
  return (
    <>
      <p className={notice} role="alert">
        {hostErrorMessage(check.error)}
      </p>
      {children}
    </>
  );
}
