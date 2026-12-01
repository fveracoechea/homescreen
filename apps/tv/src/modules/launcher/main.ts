import { Favorites } from "./ui/favorites";
import { Apps, appTileRow } from "./ui/apps";
import { useYoutubeLaunch } from "./youtube";

export type { TvAdapter, TargetRequest } from "./host";

/** Device-local launches and explicitly simulated browser previews. */
export const Launcher = { UI: { Favorites, Apps }, appTileRow, useYoutubeLaunch };
