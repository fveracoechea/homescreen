import {
  Apps,
  appTileRow,
  Favorites,
  editFailureMessage,
  preferenceWarnings,
  useYoutubeLaunch,
} from "./ui/main";
import { PinnedApps } from "./pinned-apps/main";
import { shortcutId } from "./schemas";

export type { TvAdapter, TargetRequest } from "./query-options/main";

/** Device-local launches and explicitly simulated browser previews. */
export const Launcher = {
  UI: { AppInventory: PinnedApps.AppInventory, Favorites, Apps },
  homeOrder: { forWindow: PinnedApps.favoritesFor, shortcutId },
  editFeedback: { message: editFailureMessage, warnings: preferenceWarnings },
  appTileRow,
  useYoutubeLaunch,
};
