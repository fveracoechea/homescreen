declare const __HOMESCREEN_MODE__: "development" | "production";
declare const __HOMESCREEN_API_URL__: string;
declare const __EXPLORE_MEDIA__: string;

export const Env = {
  exploreMedia: typeof __EXPLORE_MEDIA__ === "undefined" ? undefined : __EXPLORE_MEDIA__,
  mode: typeof __HOMESCREEN_MODE__ === "undefined" ? "development" : __HOMESCREEN_MODE__,
  apiUrl: typeof __HOMESCREEN_API_URL__ === "undefined" ? "" : __HOMESCREEN_API_URL__,
};
