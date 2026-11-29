import { Favorites } from "./ui/favorites";
import { Apps, appTileRow } from "./ui/apps";
import { youtubePlayer } from "./youtube";

export type { TvAdapter, TargetRequest } from "./adapter";

/** Device-local launches and explicitly simulated browser previews. */
export const Launcher = { UI: { Favorites, Apps }, appTileRow, youtubePlayer };
