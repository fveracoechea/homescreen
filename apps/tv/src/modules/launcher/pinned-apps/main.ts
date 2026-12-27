import { catalogByTarget } from "./catalog";
import { Inventory } from "./inventory";
import { Preferences } from "./preferences";
import { favoritesFor } from "./store";
import { useInventory } from "./discovery";

export type { CatalogApp, InventoryState } from "./inventory";

function lookup(appId: string) {
  return catalogByTarget.get(appId);
}

export const PinnedApps = {
  favoritesFor,
  lookup,
  inventory: Inventory,
  preferences: Preferences,
  useInventory,
};
