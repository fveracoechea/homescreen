import { shortcutId, type Favorite, type Shortcut } from "../schemas";
import type { InstalledApp } from "../../tv-host/main";
import { catalogApps, catalogByTarget } from "./catalog";

export type CatalogApp = Favorite &
  Partial<Pick<InstalledApp, "classification" | "homeShortcut" | "icon">>;

interface NativeCatalog {
  apps: readonly InstalledApp[];
  installedIds: ReadonlySet<string>;
}

export type InventoryState =
  | { availability: "unsupported" | "unconfigured" | "denied" }
  | { availability: "preview"; apps: readonly Favorite[] }
  | (NativeCatalog & { availability: "available" | "refreshing" | "limited" })
  | (NativeCatalog & { availability: "stale"; failure: InventoryFailure })
  | { availability: "loading" | "error" | "timeout" };

export type InventoryFailure = "denied" | "unconfigured" | "unsupported" | "error" | "timeout";

interface AvailableInput {
  inventory: InventoryState;
  favorites: readonly Shortcut[];
  search: string;
}

export const Inventory = {
  canBrowse(inventory: InventoryState) {
    return inventory.availability === "available" || inventory.availability === "preview";
  },
  preview: {
    availability: "preview",
    apps: catalogApps.map(({ name, appId }) => ({ name, appId })),
  } satisfies InventoryState,
  available(input: AvailableInput) {
    return Inventory.canBrowse(input.inventory) ? Inventory.candidates(input) : [];
  },
  candidates(input: AvailableInput) {
    const { inventory, favorites, search } = input;
    if (!("apps" in inventory) || inventory.availability === "limited") return [];
    const identity = (appId: string) =>
      inventory.availability === "preview" ? (catalogByTarget.get(appId)?.appId ?? appId) : appId;
    const pinned = new Set(favorites.map((app) => identity(shortcutId(app))));
    const term = search.trim().toLocaleLowerCase();
    const apps: readonly CatalogApp[] = inventory.apps;
    return apps
      .filter(
        (app) =>
          (inventory.availability === "preview" ||
            (app.homeShortcut && !/^com\.webos\.app\.hdmi\d+$/.test(app.appId))) &&
          !pinned.has(identity(app.appId)) &&
          app.name.toLocaleLowerCase().includes(term),
      )
      .sort((a, b) => a.name.localeCompare(b.name) || a.appId.localeCompare(b.appId));
  },
  note(inventory: InventoryState): string {
    switch (inventory.availability) {
      case "preview":
        return "Simulated apps for this desktop preview.";
      case "stale":
        return Inventory.note({ availability: inventory.failure });
      case "unsupported":
        return "The TV app list is unsupported. No new apps can be pinned.";
      case "unconfigured":
        return "Home Chooser is unavailable. No new apps can be pinned.";
      case "denied":
        return "Permission to read TV apps was denied. No new apps can be pinned.";
      case "refreshing":
      case "loading":
        return "Reading TV apps…";
      case "error":
        return "TV apps could not be read. No new apps can be pinned.";
      case "timeout":
        return "The TV app list timed out. No new apps can be pinned.";
      case "available":
        return "TV app list. Pinning only saves a shortcut; it does not launch an app.";
      case "limited":
        return "This TV app service does not report Home shortcuts, so no new apps can be pinned.";
    }
  },
};
