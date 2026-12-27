import type { AppVisibility } from "../schemas";
import type { CatalogApp } from "./inventory";

/**
 * @see https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/lg-debloat.py
 * @see https://github.com/webosbrew/home-chooser/blob/v0.3.0/docs/launcher-api.md#listinputs-subscribe
 */
const hiddenByDefault = new Set([
  "com.webos.app.amazon-echo",
  "com.webos.app.google-home",
  "com.webos.app.googleassistant",
  "com.webos.app.music",
  "com.webos.app.photovideo",
  "com.webos.app.cheeringtv",
  "com.webos.app.tips",
  "com.webos.app.livetv",
]);

const recoveryApps = new Set(["org.webosbrew.homechooser", "org.webosbrew.hbchannel"]);

export const Visibility = {
  canHide(appId: string) {
    return !recoveryApps.has(appId);
  },
  inCatalog: (app: CatalogApp) =>
    app.classification !== "system" ||
    hiddenByDefault.has(app.appId) ||
    recoveryApps.has(app.appId),
  hiddenBy(overrides: readonly AppVisibility[]) {
    const byId = new Map(overrides.map((app) => [app.appId, app.hidden]));
    return (appId: string, pinned = false) =>
      !recoveryApps.has(appId) && (byId.get(appId) ?? (!pinned && hiddenByDefault.has(appId)));
  },
};
