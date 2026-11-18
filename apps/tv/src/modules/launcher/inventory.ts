import { z } from "zod";
import { configuredFavorite, type Favorite } from "./policy";
import { demoApps } from "./demo";

const inventoryOutput = z.discriminatedUnion("availability", [
  z.strictObject({
    availability: z.literal("available"),
    apps: z
      .array(configuredFavorite)
      .max(512)
      .refine((apps) => new Set(apps.map((app) => app.appId)).size === apps.length),
  }),
  z.strictObject({ availability: z.literal("unsupported") }),
  z.strictObject({ availability: z.literal("unconfigured") }),
  z.strictObject({ availability: z.literal("denied") }),
]);

type InventoryOutput = z.infer<typeof inventoryOutput>;
export type InventoryState =
  | InventoryOutput
  | { availability: "preview"; apps: readonly Favorite[] }
  | { availability: "loading" | "error" };

/** A future approved adapter supplies normalized records, never resource URLs. */
export interface InventoryReader {
  scope: string;
  read(input: { signal: AbortSignal }): Promise<unknown>;
}

export const Inventory = {
  preview: {
    availability: "preview",
    apps: demoApps.map(({ name, appId }) => ({ name, appId })),
  } satisfies InventoryState,
  async read(input: { reader: InventoryReader; signal: AbortSignal }): Promise<InventoryOutput> {
    const { reader, signal } = input;
    signal.throwIfAborted();
    const result = await reader.read({ signal });
    signal.throwIfAborted();
    return inventoryOutput.parse(result);
  },
  available(input: { inventory: InventoryState; favorites: readonly Favorite[]; search: string }) {
    const { inventory, favorites, search } = input;
    if (!("apps" in inventory)) return [];
    const pinned = new Set(favorites.map((app) => app.appId));
    const term = search.trim().toLocaleLowerCase();
    return inventory.apps
      .filter((app) => !pinned.has(app.appId) && app.name.toLocaleLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name) || a.appId.localeCompare(b.appId));
  },
  note(inventory: InventoryState): string {
    switch (inventory.availability) {
      case "preview":
        return "Preview apps. Not read from your TV. TV app listing is unsupported.";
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
