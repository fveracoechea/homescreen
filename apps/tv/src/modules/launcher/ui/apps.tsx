import { useEffect, useRef, useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { useMutation } from "@tanstack/preact-query";
import { tv } from "tailwind-variants";
import { CardButton } from "../../../components/card/card";
import { Button } from "../../../components/button/button";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { Section } from "../../../components/section/section";
import { favoritesFor } from "../store";
import { catalogByTarget } from "../catalog";
import { Checks, useAppCheck, scopeFor } from "../checks";
import { adapterFor, type TvAdapter } from "../adapter";
import type { LauncherRuntime } from "../inventory";
import type { Favorite } from "../policy";
import { AppLogo } from "./app-logo";
import { preferenceWarnings } from "./edit-feedback";

const styles = tv({
  slots: {
    rail: "sm:[--rail-columns:4] lg:[--rail-columns:6] 2xl:[--rail-columns:8]",
    tile: "flex aspect-[1.85] items-center justify-center p-4",
    logo: "flex h-[72%] w-4/5 max-w-40 items-center justify-center",
    name: "mt-3 block text-[length:var(--type-card-title)]",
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

interface AppsProps extends Partial<LauncherRuntime> {
  adapter?: TvAdapter;
}

export function Apps(props: AppsProps) {
  const { mode = "auto", adapter = adapterFor({ host: window, mode }) } = props;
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
  const store = favoritesFor(window);
  const { favorites, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return (
    <Section title="Your Apps" headingId="apps-heading">
      {favorites.length ? (
        <Carousel
          size="compact"
          class={classes.rail()}
          aria-label="Your Apps"
          navigationRow={adapter.kind === "unsupported" ? undefined : appTileRow}
        >
          {favorites.map((app) => (
            <AppTile key={app.appId} app={app} adapter={adapter} />
          ))}
        </Carousel>
      ) : (
        <p>No pinned apps. Choose apps in Settings.</p>
      )}
      {favorites.length > 0 && adapter.kind === "unsupported" && (
        <p>App launching is unavailable on this device.</p>
      )}
      {warning && <output class={classes.notice()}>{preferenceWarnings[warning]}</output>}
    </Section>
  );
}

interface AppTileProps {
  app: Favorite;
  adapter: TvAdapter;
}

function AppTile(props: AppTileProps) {
  const { app, adapter } = props;
  const [controller] = useState(() => new AbortController());
  const tile = useRef<HTMLButtonElement>(null);
  const simulated = adapter.kind === "demo";
  const supported = adapter.kind !== "unsupported";
  const catalog = catalogByTarget.get(app.appId);
  // One failed check must not suspend other tiles or prevent an unknown-status launch.
  const check = useAppCheck(adapter, app);
  const launch = useMutation({
    mutationKey: ["launcher-launch", adapter.scope, scopeFor(adapter), app.appId],
    mutationFn: () => adapter.launch({ appId: app.appId, signal: controller.signal }),
    networkMode: "always",
    retry: false,
  });
  useEffect(
    function cancelLaunchOnExit() {
      return () => controller.abort();
    },
    [controller],
  );
  const missing = check.isSuccess && check.data === "missing";
  return (
    <CarouselItem>
      <CardButton
        ref={tile}
        class={styles({ brand: catalog?.brand }).tile()}
        aria-label={`${simulated ? "Preview" : "Open"} ${app.name}`}
        disabled={!supported || missing}
        aria-busy={launch.isPending}
        data-nav-id={JSON.stringify([app.appId, "preview"])}
        data-nav-row={appTileRow}
        data-nav-item={app.appId}
        data-nav-action="preview"
        data-nav-fallback="content"
        onClick={() => {
          if (!launch.isPending) launch.mutate();
        }}
      >
        <span class={classes.logo()}>
          <AppLogo appId={app.appId} />
        </span>
      </CardButton>
      <span class={classes.name()}>{app.name}</span>
      {missing && <p class={classes.notice()}>Not installed</p>}
      {check.isError && (
        <p class={classes.notice()} role="alert">
          {check.error.message}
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
      {launch.isError && <p role="alert">{launch.error.message}</p>}
      {launch.isPending && <output>Opening {app.name}</output>}
      {launch.isSuccess && (
        <output class={classes.notice()}>
          {simulated
            ? `${app.name} preview only. Simulated launch; no app was launched.`
            : `${app.name} launch requested.`}
        </output>
      )}
    </CarouselItem>
  );
}
