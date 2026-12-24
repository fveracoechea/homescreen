import { catalogByTarget } from "./catalog";
import { Inventory } from "./inventory";
import { Preferences } from "./preferences";
import { favoritesFor } from "./store";

export type { InventoryState } from "./inventory";

function lookup(appId: string) {
  return catalogByTarget.get(appId);
}

export const PinnedApps = { favoritesFor, lookup, inventory: Inventory, preferences: Preferences };
