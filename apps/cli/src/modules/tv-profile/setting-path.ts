import { Schema } from "effect";
import { SettingName } from "../web-os/main";

export const SettingPath = Schema.Union([
  Schema.TemplateLiteral([
    "privacy.",
    Schema.Literals(
      SettingName.literals.filter(
        (setting) => setting !== "autoUpdate" && setting !== "homebrewBlockUpdates",
      ),
    ),
  ]),
  Schema.Literals(["updates.autoUpdate", "updates.homebrew"]),
]);

export function settingPath(setting: typeof SettingName.Type): typeof SettingPath.Type {
  if (setting === "autoUpdate") return "updates.autoUpdate";
  if (setting === "homebrewBlockUpdates") return "updates.homebrew";
  return `privacy.${setting}`;
}
