import { Settings } from "./ui/settings";
import { createScope } from "./query";

export type { StatusScope } from "./query";
export const HomeControl = { createScope, UI: { Settings } };
