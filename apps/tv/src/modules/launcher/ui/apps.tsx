import { useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { tv } from "tailwind-variants";
import { CardButton } from "../../../components/card/card";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { Section } from "../../../components/section/section";
import { favoritesFor } from "../store";
import { demoApps } from "../demo";
import { Inventory, type LauncherRuntime } from "../inventory";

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

/** The no-device launcher is usable offline and never dispatches a TV action. */
export function Apps(props: Partial<LauncherRuntime>) {
  const { mode = "demo" } = props;
  const inventory = Inventory.select({ mode, host: window });
  const simulated = inventory.availability === "preview";
  const store = favoritesFor(window);
  const { favorites, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [notice, setNotice] = useState("");
  const apps = favorites;
  const classes = styles();
  return (
    <Section title="Your Apps" headingId="apps-heading">
      <Carousel size="compact" aria-label="Your Apps">
        {apps.map((app) => {
          const demo = demoApps.find((item) => item.appId === app.appId);
          return (
            <CarouselItem key={app.appId}>
              <CardButton
                class={styles({ brand: demo?.brand }).tile()}
                aria-label={`${simulated ? "Preview" : "Open"} ${app.name}`}
                disabled={!simulated}
                data-nav-id={JSON.stringify([app.appId, "preview"])}
                data-nav-row="app-tiles"
                data-nav-item={app.appId}
                data-nav-action="preview"
                onClick={() =>
                  setNotice(`${app.name} preview only. Simulated launch; no app was launched.`)
                }
              >
                {demo?.mark ?? app.name}
              </CardButton>
              <span class={classes.name()}>{app.name}</span>
            </CarouselItem>
          );
        })}
      </Carousel>
      {apps.length === 0 && <p>No pinned apps. Choose apps in Settings.</p>}
      <p>
        {simulated
          ? "Browser preview. Installation and launches are simulated; no TV requests are made."
          : inventory.availability === "unsupported"
            ? "This runtime does not support webOS app launches. Your favorites are kept."
            : "webOS launcher integration is not configured. Your favorites are kept."}
      </p>
      {warning && <output class={classes.notice()}>{warning}</output>}
      {simulated && notice && <output class={classes.notice()}>{notice}</output>}
    </Section>
  );
}
