import { parseFavorite, shortcutId, type Favorite, type Shortcut } from "../schemas";
import type { InstalledApp } from "../../tv-host/main";
import { catalogApps, catalogByTarget } from "./catalog";

export type CatalogApp = Favorite & Partial<Pick<InstalledApp, "classification" | "icon">>;

type InventoryOutput =
  | { availability: "available"; apps: Favorite[] }
  | { availability: "unsupported" | "unconfigured" | "denied" };
export type InventoryState =
  | { availability: "unsupported" | "unconfigured" | "denied" }
  | { availability: "preview" | "available" | "stale"; apps: readonly CatalogApp[] }
  | { availability: "loading" | "error" };

/** A future approved adapter supplies normalized records, never resource URLs. */
export interface InventoryReader {
  scope: string;
  read(input: { signal: AbortSignal }): Promise<unknown>;
}

interface ReadInput {
  reader: InventoryReader;
  signal: AbortSignal;
}

interface AvailableInput {
  inventory: InventoryState;
  favorites: readonly Shortcut[];
  search: string;
}

export const Inventory = {
  preview: {
    availability: "preview",
    apps: catalogApps.map(({ name, appId }) => ({ name, appId })),
  } satisfies InventoryState,
  async read(input: ReadInput): Promise<InventoryOutput> {
    const { reader, signal } = input;
    signal.throwIfAborted();
    const result = await reader.read({ signal });
    signal.throwIfAborted();
    if (!result || typeof result !== "object" || !("availability" in result))
      throw new Error("Invalid TV app list");
    if (result.availability === "available") {
      if (
        Object.keys(result).length !== 2 ||
        !("apps" in result) ||
        !Array.isArray(result.apps) ||
        result.apps.length > 512
      )
        throw new Error("Invalid TV app list");
      const apps = result.apps.map(parseFavorite);
      if (new Set(apps.map((app) => app.appId)).size !== apps.length)
        throw new Error("Duplicate TV app");
      return { availability: "available", apps };
    }
    if (
      Object.keys(result).length === 1 &&
      (result.availability === "unsupported" ||
        result.availability === "unconfigured" ||
        result.availability === "denied")
    )
      return { availability: result.availability };
    throw new Error("Invalid TV app list");
  },
  available(input: AvailableInput) {
    const { inventory, favorites, search } = input;
    if (!("apps" in inventory)) return [];
    const pinned = new Set(
      favorites.map((app) => {
        const id = shortcutId(app);
        return catalogByTarget.get(id)?.appId ?? id;
      }),
    );
    const term = search.trim().toLocaleLowerCase();
    return inventory.apps
      .filter(
        (app) =>
          !pinned.has(catalogByTarget.get(app.appId)?.appId ?? app.appId) &&
          app.name.toLocaleLowerCase().includes(term),
      )
      .sort((a, b) => a.name.localeCompare(b.name) || a.appId.localeCompare(b.appId));
  },
  note(inventory: InventoryState): string {
    switch (inventory.availability) {
      case "preview":
        return "Preview apps. Not read from your TV. Installation is simulated; TV app listing is unsupported.";
      case "stale":
        return "TV apps could not be refreshed. Showing the last available list.";
      case "unsupported":
        return "TV app listing is unsupported. Your pinned apps are kept; installation is not checked.";
      case "unconfigured":
        return "No TV app source is configured. Your pinned apps are kept; installation is not checked.";
      case "denied":
        return "Permission to read TV apps was denied. Your pinned apps are kept; installation is not checked.";
      case "loading":
        return "Reading TV apps. Your pinned apps remain editable; installation is not checked yet.";
      case "error":
        return "TV apps could not be read. Your pinned apps are kept; installation is not checked.";
      case "available":
        return "TV app list. Pinning only saves a shortcut; it does not launch an app.";
    }
  },
};
