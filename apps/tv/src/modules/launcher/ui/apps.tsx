import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { tv } from "tailwind-variants";
import { CardButton } from "../../../components/card/card";
import { Button } from "../../../components/button/button";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { PinnedApps, type CatalogApp } from "../pinned-apps/main";
import { tvHost } from "../../../runtime";
import { Checks, useAppCheck } from "./checks";
import { scopeFor, type TvAdapter } from "../query-options/main";
import { useLaunch } from "./use-launch";
import type { Favorite } from "../schemas";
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

function AppTiles(props: AppTilesProps) {
  const { adapter } = props;
  const store = PinnedApps.favoritesFor(window, adapter.kind === "demo");
  const { favorites, preview, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const inventory = PinnedApps.useInventory(adapter);
  const catalog = "apps" in inventory ? inventory.apps : [];
  const native = adapter.kind === "native" && preview;
  const apps = native ? catalog.filter((app) => app.classification !== "system") : favorites;
  const byId = new Map(catalog.map((app) => [app.appId, app]));
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(function focusDiscoveredApps() {
    if (!native || document.activeElement !== document.body) return;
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
          {apps.map((app) => (
            <AppTile
              key={app.appId}
              app={app}
              metadata={adapter.kind === "native" ? byId.get(app.appId) : undefined}
              adapter={adapter}
              checkInstallation={!native}
            />
          ))}
        </Carousel>
      ) : (
        <p>
          {native && inventory.availability === "available"
            ? "No launchable TV apps were found. You can add a custom app in Settings."
            : "No pinned apps. Choose apps in Settings."}
        </p>
      )}
      {native && inventory.availability !== "available" && (
        <p>{PinnedApps.inventory.note(inventory)}</p>
      )}
      {adapter.kind === "unsupported" && <p>App launching is unavailable on this device.</p>}
      {warning && <output className={classes.notice()}>{preferenceWarnings[warning]}</output>}
    </section>
  );
}

interface AppTileProps {
  app: Favorite;
  metadata: CatalogApp | undefined;
  adapter: TvAdapter;
  checkInstallation: boolean;
}

function AppTile(props: AppTileProps) {
  const { app, adapter, metadata, checkInstallation } = props;
  const tile = useRef<HTMLButtonElement>(null);
  const simulated = adapter.kind === "demo";
  const supported = adapter.kind !== "unsupported";
  const catalog = PinnedApps.lookup(app.appId);
  const check = useAppCheck(adapter, app, checkInstallation);
  const { mutation: launch, start } = useLaunch(adapter, app.appId);
  const missing = checkInstallation && check.isSuccess && check.data === "missing";
  return (
    <CarouselItem>
      <CardButton
        ref={tile}
        className={styles({ brand: catalog?.brand }).tile()}
        aria-label={`${simulated ? "Preview" : "Open"} ${app.name}`}
        disabled={!supported || missing}
        aria-busy={launch.isPending}
        data-nav-id={JSON.stringify([app.appId, "preview"])}
        data-nav-row={appTileRow}
        data-nav-item={app.appId}
        data-nav-action="preview"
        data-nav-fallback="content"
        onClick={() => start()}
      >
        <span className={classes.logo()}>
          <AppLogo appId={app.appId} fallback={app.name} native={metadata} />
        </span>
      </CardButton>
      {!checkInstallation && metadata?.classification === "unknown" && (
        <p className={classes.notice()}>Installation classification unknown</p>
      )}
      {missing && <p className={classes.notice()}>Not installed</p>}
      {check.isError && (
        <p className={classes.notice()} role="alert">
          {hostErrorMessage(check.error)}
        </p>
      )}
      {check.isError && !simulated && (
        <Button
          size="small"
          variant="ghost"
          data-nav-id={JSON.stringify([app.appId, "retry-check"])}
          data-nav-row="app-checks"
          data-nav-item={app.appId}
          data-nav-action="retry-check"
          onClick={() => {
            tile.current?.focus({ preventScroll: true });
            check.refetch().catch(() => {});
          }}
        >
          Retry {app.name} check
        </Button>
      )}
      <LaunchFeedback name={app.name} launch={launch} simulated={simulated} />
    </CarouselItem>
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
