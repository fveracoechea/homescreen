import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { tv } from "tailwind-variants";
import { CardButton } from "../../../components/card/card";
import { Button } from "../../../components/button/button";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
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

const styles = tv({
  slots: {
    tile: [
      "relative grid aspect-[1.75] place-items-center rounded-[var(--launcher-card-radius)]",
      "text-center",
    ],
    logo: [
      "absolute inset-0 m-auto flex items-center justify-center",
      "h-[72%] w-[var(--launcher-logo-width)]",
    ],
    notice: "min-h-[1.5em] text-[length:var(--type-caption)]",
  },
  variants: {
    brand: {
      netflix: { tile: "bg-[#26191e] text-[#ff6069] hover:bg-[#38222a]" },
      youtube: { tile: "bg-[#26191e] hover:bg-[#38222a]" },
      prime: { tile: "bg-[#17415e] text-white hover:bg-[#205576]" },
      spotify: { tile: "bg-[#163d29] text-[#7bf1a5] hover:bg-[#205537]" },
      max: { tile: "bg-[#223867] text-white hover:bg-[#304b80]" },
      aurora: { tile: "bg-[#263a48] text-white hover:bg-[#345064]" },
      vix: { tile: "bg-[#482812] text-[#ffbc7e] hover:bg-[#60371b]" },
      peacock: { tile: "bg-[#25262a] text-white hover:bg-[#35363c]" },
      twitch: { tile: "bg-[#39265c] text-white hover:bg-[#4d347b]" },
    },
  },
});

const classes = styles();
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
      <div className="flex gap-5" aria-hidden="true">
        {[0, 1, 2, 3].map((slot) => (
          <Skeleton key={slot} className="aspect-[1.75] w-52 shrink-0" />
        ))}
      </div>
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
      {warning && <output className={classes.notice()}>{preferenceWarnings[warning]}</output>}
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
  const catalog = PinnedApps.lookup(id);
  const check = useAppCheck(adapter, id, checkInstallation);
  const { mutation: launch, start } = useLaunch(adapter, target.appId);
  const missing =
    missingFromInventory || (checkInstallation && check.isSuccess && check.data === "missing");
  return (
    <CarouselItem>
      <CardButton
        ref={tile}
        className={styles({ brand: catalog?.brand }).tile()}
        aria-label={`${simulated ? "Preview" : "Open"} ${name}`}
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
        <span className={classes.logo()}>
          <AppLogo appId={id} fallback={name} native={metadata} />
        </span>
      </CardButton>
      {!checkInstallation && metadata?.classification === "unknown" && (
        <p className={classes.notice()}>Installation classification unknown</p>
      )}
      {missing && <p className={classes.notice()}>Not installed</p>}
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
      <p className={classes.notice()} role="alert">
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
    <output className={classes.notice()}>
      {simulated
        ? `${name} preview only. Simulated launch; no app was launched.`
        : `${name} launch requested.`}
    </output>
  );
}
