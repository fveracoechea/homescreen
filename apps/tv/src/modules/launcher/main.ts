import { Apps, appTileRow, Favorites, useYoutubeLaunch } from "./ui/main";

export type { TvAdapter, TargetRequest } from "./query-options/main";

/** Device-local launches and explicitly simulated browser previews. */
export const Launcher = { UI: { Favorites, Apps }, appTileRow, useYoutubeLaunch };
