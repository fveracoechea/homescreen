import { Apps, appTileRow, Favorites, useYoutubeLaunch } from "./ui/main";
import { PinnedApps } from "./pinned-apps/main";

export type { TvAdapter, TargetRequest } from "./query-options/main";

/** Device-local launches and explicitly simulated browser previews. */
export const Launcher = {
  UI: { AppInventory: PinnedApps.AppInventory, Favorites, Apps },
  appTileRow,
  useYoutubeLaunch,
};
