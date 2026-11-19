import { useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { useLocation } from "preact-iso";
import { tv } from "tailwind-variants";
import { Button } from "../../../components/button";
import { CardButton } from "../../../components/card";
import { Rail } from "../../../components/layout";
import { Section } from "../../../components/section";
import { Icon } from "../../../components/icon";
import { favoritesFor } from "../store";
import { demoApps } from "../demo";

const styles = tv({
  slots: {
    item: "w-[clamp(150px,13vw,250px)] shrink-0",
    tile: [
      "flex aspect-[1.85] items-center justify-center p-4",
      "text-[length:var(--type-heading)] font-semibold tracking-tight",
    ],
    name: "mt-3 block text-[length:var(--type-caption)]",
    notice: "min-h-[1.5em] text-[length:var(--type-caption)]",
  },
  variants: {
    brand: {
      netflix: { tile: "bg-[#26191e] text-[#ff6069] hover:bg-[#38222a]" },
      youtube: { tile: "bg-[#f4f6fa] text-[#20242b] hover:bg-white" },
      disney: { tile: "bg-[#183c72] text-white hover:bg-[#214d8b]" },
      prime: { tile: "bg-[#17415e] text-white hover:bg-[#205576]" },
      plex: { tile: "bg-[#2c2c30] text-[#f4c368] hover:bg-[#3b3b40]" },
      apple: { tile: "bg-[#25262a] text-white hover:bg-[#35363c]" },
    },
  },
});

/** The no-device launcher is usable offline and never dispatches a TV action. */
export function Apps() {
  const store = favoritesFor(window);
  const { favorites, warning, preview } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [notice, setNotice] = useState("");
  const { route } = useLocation();
  const apps = preview ? demoApps : favorites;
  const classes = styles();
  return (
    <Section
      title={preview ? "Preview apps" : "Pinned apps"}
      headingId="apps-heading"
      actions={
        <Button
          variant="ghost"
          data-nav-id="manage-favorites"
          data-nav-row="apps-heading"
          onClick={() => route("/favorites")}
        >
          <Icon name="edit" /> Edit favorites
        </Button>
      }
    >
      <Rail aria-label="Favorite apps">
        {apps.map((app) => {
          const demo = demoApps.find((item) => item.appId === app.appId);
          return (
            <li class={classes.item()} key={app.appId}>
              <CardButton
                class={styles({ brand: demo?.brand }).tile()}
                aria-label={`Preview ${app.name}`}
                data-nav-id={JSON.stringify([app.appId, "preview"])}
                data-nav-row="app-tiles"
                data-nav-item={app.appId}
                data-nav-action="preview"
                onClick={() =>
                  setNotice(`${app.name} preview only. No TV is connected; no app was launched.`)
                }
              >
                {demo?.mark ?? app.name}
              </CardButton>
              <span class={classes.name()}>{app.name}</span>
            </li>
          );
        })}
      </Rail>
      {!preview && apps.length === 0 && <p>No pinned apps. Choose apps in Edit favorites.</p>}
      <output class={classes.notice()}>
        {notice ||
          warning ||
          (preview
            ? "Demo app list. Nothing is pinned yet; no TV is connected."
            : "Saved on this device. TV launch is not available in this preview.")}
      </output>
    </Section>
  );
}
