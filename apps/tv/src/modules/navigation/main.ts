import { links } from "./links";
import { settings } from "./settings";
import { History } from "./history/main";
import * as UI from "./ui/main";

export const Navigation = { links, settings, trackTraversal: History.trackTraversal, UI };
