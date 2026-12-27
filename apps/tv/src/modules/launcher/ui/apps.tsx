import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "../../../components/button/button";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { LogoTile, logoTileImage } from "../../../components/logo-tile/logo-tile";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { PinnedApps, type CatalogApp, type InventoryState } from "../pinned-apps/main";
import { tvHost } from "../../../runtime";
import { Checks, useAppCheck } from "./checks";
import { scopeFor, type TvAdapter } from "../query-options/main";
import { useLaunch } from "./use-launch";
import { shortcutId, type Shortcut } from "../schemas";
import { HdmiDiscovery } from "../../hdmi-discovery/main";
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

function emptyRow(hasHiddenApps: boolean, hasCatalog: boolean) {
  if (hasHiddenApps) return "All apps in this row are hidden. Show them in Settings.";
  if (hasCatalog) return "No launchable TV apps were found.";
  return "No pinned apps. Choose apps in Settings.";
}

interface EmptyAppsProps {
  inventory: InventoryState;
  showCatalog: boolean;
  hasHiddenApps: boolean;
}

function EmptyApps(props: EmptyAppsProps) {
  const { inventory, showCatalog, hasHiddenApps } = props;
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
  return <p>{emptyRow(hasHiddenApps, showCatalog && inventory.availability === "available")}</p>;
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
  const byInputId = useFavoriteInputs(adapter, favorites);
  const isHidden = PinnedApps.visibility.hiddenBy(visibility);
  const source = showCatalog ? catalog.filter(PinnedApps.visibility.inCatalog) : favorites;
  const apps = source.filter((app) => "inputId" in app || !isHidden(app.appId, !showCatalog));
  const byId = new Map(catalog.map((app) => [app.appId, app]));
  const installedIds = native && "installedIds" in inventory ? inventory.installedIds : undefined;
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(function focusDiscoveredApps() {
    if (!showCatalog || document.activeElement !== document.body) return;
    section.current
      ?.querySelector<HTMLButtonElement>(`button[data-nav-row="${appTileRow}"]:enabled`)
      ?.focus({ preventScroll: true });
  });
  return (
    <section ref={section} aria-label="Your Apps" className="min-w-0">
      {apps.length ? (
        <Carousel
          size="apps"
          aria-label="Your Apps"
          navigationRow={adapter.kind === "unsupported" ? undefined : appTileRow}
        >
          {apps.map((app) => {
            const id = shortcutId(app);
            const appShortcut = "appId" in app;
            return (
              <AppTile
                key={id}
                id={id}
                name={app.name}
                metadata={appShortcut ? byId.get(id) : undefined}
                target={launchTarget(app, byInputId)}
                adapter={adapter}
                checkInstallation={appShortcut && !showCatalog && !installedIds}
                missingFromInventory={appShortcut && installedIds?.has(id) === false}
              />
            );
          })}
        </Carousel>
      ) : (
        <EmptyApps
          inventory={inventory}
          showCatalog={showCatalog}
          hasHiddenApps={source.length > 0}
        />
      )}
      {native && <CatalogNotice inventory={inventory} showCatalog={showCatalog} />}
      {adapter.kind === "unsupported" && <p>App launching is unavailable on this device.</p>}
      {warning && <output className={notice}>{preferenceWarnings[warning]}</output>}
    </section>
  );
}

function useFavoriteInputs(adapter: TvAdapter, favorites: readonly Shortcut[]) {
  const { inputs, fresh } = HdmiDiscovery.useDiscovery(
    adapter === tvHost && favorites.some((item) => "inputId" in item),
  );
  return new Map(fresh ? inputs?.map((input) => [input.inputId, input]) : []);
}

interface TileTarget {
  appId: string;
  params?: HdmiInput["params"];
  unavailable?: string;
}

function launchTarget(app: Shortcut, inputs: ReadonlyMap<string, HdmiInput>): TileTarget {
  if ("appId" in app) return app;
  const input = inputs.get(app.inputId);
  if (!input) return { appId: "", unavailable: "HDMI input unavailable" };
  if (input.connected === false) return { appId: input.id, unavailable: "HDMI input disconnected" };
  return { appId: input.id, params: input.params };
}

interface AppTileProps {
  id: string;
  name: string;
  metadata: CatalogApp | undefined;
  target: TileTarget;
  adapter: TvAdapter;
  checkInstallation: boolean;
  missingFromInventory: boolean;
}

function AppTile(props: AppTileProps) {
  const { id, name, adapter, metadata, target, checkInstallation, missingFromInventory } = props;
  const tile = useRef<HTMLButtonElement>(null);
  const simulated = adapter.kind === "demo";
  const supported = adapter.kind !== "unsupported";
  const check = useAppCheck(adapter, id, checkInstallation);
  const { mutation: launch, start } = useLaunch(adapter, target.appId);
  const missing =
    missingFromInventory || (checkInstallation && check.isSuccess && check.data === "missing");
  return (
    <CarouselItem className="break-words">
      <LogoTile
        as="button"
        size="large"
        ref={tile}
        aria-label={`${simulated ? "Preview" : "Open"} ${name}`}
        title={name}
        disabled={!supported || missing}
        aria-disabled={Boolean(target.unavailable)}
        aria-busy={launch.isPending}
        data-nav-id={JSON.stringify([id, "preview"])}
        data-nav-row={appTileRow}
        data-nav-item={id}
        data-nav-action="preview"
        data-nav-fallback="content"
        onClick={target.unavailable ? undefined : () => start(target.params)}
      >
        <AppLogo
          appId={id}
          fallback={name}
          native={metadata}
          imageClassName={logoTileImage({ class: metadata ? undefined : "object-contain" })}
        />
      </LogoTile>
      {!checkInstallation && metadata?.classification === "unknown" && (
        <p className={notice}>Installation classification unknown</p>
      )}
      {missing && <p className={notice}>Not installed</p>}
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
              check.refetch().catch(() => {});
            }}
          >
            Retry {name} check
          </Button>
        )}
      </CheckFeedback>
      <LaunchFeedback name={name} launch={launch} simulated={simulated} />
    </CarouselItem>
  );
}

interface CheckFeedbackProps {
  check: ReturnType<typeof useAppCheck>;
  children: ReactNode;
}

function CheckFeedback(props: CheckFeedbackProps) {
  const { check, children } = props;
  if (!check.isError) return null;
  return (
    <>
      <p className={notice} role="alert">
        {hostErrorMessage(check.error)}
      </p>
      {children}
    </>
  );
}

interface LaunchFeedbackProps {
  name: string;
  launch: ReturnType<typeof useLaunch>["mutation"];
  simulated: boolean;
}

function LaunchFeedback(props: LaunchFeedbackProps) {
  const { launch, name, simulated } = props;
  if (launch.isError) return <p role="alert">{hostErrorMessage(launch.error)}</p>;
  if (launch.isPending) return <output>Opening {name}</output>;
  if (!launch.isSuccess) return null;
  return (
    <output className={notice}>
      {simulated
        ? `${name} preview only. Simulated launch; no app was launched.`
        : `${name} launch requested.`}
    </output>
  );
}
