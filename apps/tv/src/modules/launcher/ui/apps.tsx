import { useEffect, useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useMutation,
  type UseQueryResult,
} from "@tanstack/preact-query";
import { tv } from "tailwind-variants";
import { CardButton } from "../../../components/card/card";
import { Button } from "../../../components/button/button";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { Section } from "../../../components/section/section";
import { favoritesFor } from "../store";
import { demoApps } from "../demo";
import { adapterFor, type TvAdapter } from "../adapter";
import type { LauncherRuntime } from "../inventory";
import type { Favorite } from "../policy";

const styles = tv({
  slots: {
    tile: [
      "flex aspect-[1.85] items-center justify-center p-4",
      "text-[length:var(--type-heading)] font-semibold tracking-tight",
    ],
    name: "mt-3 block text-[length:var(--type-card-title)]",
    notice: "min-h-[1.5em] text-[length:var(--type-caption)]",
  },
  variants: {
    brand: {
      netflix: { tile: "bg-[#26191e] text-[#ff6069] hover:bg-[#38222a]" },
      youtube: { tile: "bg-[#f4f6fa] text-[#20242b] hover:bg-white" },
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
const scopes = new WeakMap<TvAdapter, number>();
let nextScope = 0;

interface AppsProps extends Partial<LauncherRuntime> {
  adapter?: TvAdapter;
}

function scopeFor(adapter: TvAdapter): number {
  let scope = scopes.get(adapter);
  if (scope === undefined) {
    scope = nextScope++;
    scopes.set(adapter, scope);
  }
  return scope;
}

export function Apps(props: AppsProps) {
  const { mode = "auto", adapter = adapterFor({ host: window, mode }) } = props;
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <AppTiles key={scopeFor(adapter)} adapter={adapter} client={client} />
    </QueryClientProvider>
  );
}

interface AppTilesProps {
  adapter: TvAdapter;
  client: QueryClient;
}

function AppTiles(props: AppTilesProps) {
  const { adapter, client } = props;
  const simulated = adapter.kind === "demo";
  const store = favoritesFor(window);
  const { favorites, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  useEffect(
    function refreshOnForeground() {
      const host = document;
      const queryKey = ["launcher", adapter.scope, scopeFor(adapter)];
      let hidden = host.hidden;
      function onVisibility() {
        const wasHidden = hidden;
        hidden = host.hidden;
        if (hidden) client.cancelQueries({ queryKey }).catch(() => {});
        else if (wasHidden) client.invalidateQueries({ queryKey }).catch(() => {});
      }

      host.addEventListener("visibilitychange", onVisibility);
      return () => host.removeEventListener("visibilitychange", onVisibility);
    },
    [adapter, client],
  );
  return (
    <Section title="Your Apps" headingId="apps-heading">
      <Carousel size="compact" aria-label="Your Apps">
        {favorites.map((app) => (
          <AppTile key={app.appId} app={app} adapter={adapter} />
        ))}
      </Carousel>
      {favorites.length === 0 && <p>No pinned apps. Choose apps in Settings.</p>}
      <p>
        {simulated
          ? "Browser preview. Installation and launches are simulated; no TV requests are made."
          : adapter.kind === "unsupported"
            ? "This runtime does not support webOS app launches. Your favorites are kept."
            : "Known app IDs checked on this TV. Installation does not guarantee launch. C3 compatibility is unverified."}
      </p>
      {warning && <output class={classes.notice()}>{warning}</output>}
    </Section>
  );
}

interface AppTileProps {
  app: Favorite;
  adapter: TvAdapter;
}

function installationLabel(input: {
  adapter: TvAdapter;
  check: UseQueryResult<"installed" | "missing">;
}): string {
  const { adapter, check } = input;
  if (adapter.kind === "unsupported") return "Installation not checked";
  if (check.isFetching) return "Checking installation";
  if (!check.isSuccess) return "Installation unknown";
  if (check.data === "missing") return "Not installed";
  return adapter.kind === "demo" ? "Simulated installation" : "Installed";
}

function AppTile(props: AppTileProps) {
  const { app, adapter } = props;
  const [controller] = useState(() => new AbortController());
  const simulated = adapter.kind === "demo";
  const supported = adapter.kind !== "unsupported";
  const demo = demoApps.find((item) => item.appId === app.appId);
  // One failed check must not suspend other tiles or prevent an unknown-status launch.
  const check = useQuery({
    queryKey: ["launcher", adapter.scope, scopeFor(adapter), app.appId],
    queryFn: ({ signal }) => adapter.check({ appId: app.appId, signal }),
    enabled: supported,
    networkMode: "always",
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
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
        class={styles({ brand: demo?.brand }).tile()}
        aria-label={`${simulated ? "Preview" : "Open"} ${app.name}`}
        disabled={!supported || missing}
        aria-busy={launch.isPending}
        data-nav-id={JSON.stringify([app.appId, "preview"])}
        data-nav-row="app-tiles"
        data-nav-item={app.appId}
        data-nav-action="preview"
        onClick={() => {
          if (!launch.isPending) launch.mutate();
        }}
      >
        {demo?.mark ?? app.name}
      </CardButton>
      <span class={classes.name()}>{app.name}</span>
      <p>{installationLabel({ adapter, check })}</p>
      {supported && !simulated && (
        <Button
          size="small"
          variant="ghost"
          data-nav-id={JSON.stringify([app.appId, "retry-check"])}
          data-nav-row="app-checks"
          data-nav-item={app.appId}
          data-nav-action="retry-check"
          onClick={() => {
            check.refetch().catch(() => {});
          }}
        >
          Retry {app.name} check
        </Button>
      )}
      {check.isError && <p role="alert">{check.error.message}</p>}
      {launch.isError && <p role="alert">{launch.error.message}</p>}
      {launch.isPending && <output>Opening {app.name}</output>}
      {launch.isSuccess && (
        <output class={classes.notice()}>
          {simulated
            ? `${app.name} preview only. Simulated launch; no app was launched.`
            : `${app.name} launch requested. If it did not open, try again.`}
        </output>
      )}
    </CarouselItem>
  );
}
