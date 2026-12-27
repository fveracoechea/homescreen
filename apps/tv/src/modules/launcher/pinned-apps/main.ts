import { catalogByTarget } from "./catalog";
import { Inventory } from "./inventory";
import { Preferences } from "./preferences";
import { favoritesFor } from "./store";
import { inventoryFor, useInventory } from "./discovery";
import { Visibility } from "./visibility";

export type { CatalogApp, InventoryState } from "./inventory";

function lookup(appId: string) {
  return catalogByTarget.get(appId);
}

export const PinnedApps = {
  favoritesFor,
  lookup,
  inventory: Inventory,
  inventoryFor,
  preferences: Preferences,
  useInventory,
  visibility: Visibility,
};
