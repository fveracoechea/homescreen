import { Schema } from "effect";
import {
  PreloadSettingName,
  PrivacySettingName,
  PromotionalMembership,
  type PromotionalSetting,
  type SettingName,
} from "../web-os/main";

export const SettingPath = Schema.Union([
  Schema.TemplateLiteral(["privacy.", PrivacySettingName]),
  PreloadSettingName,
  Schema.toEncoded(PromotionalMembership),
  Schema.Literals(["updates.autoUpdate", "updates.homebrew"]),
]);

export function settingPath(
  setting: typeof SettingName.Type | PromotionalSetting,
): typeof SettingPath.Type {
  if (setting === "autoUpdate") return "updates.autoUpdate";
  if (setting === "homebrewBlockUpdates") return "updates.homebrew";
  return Schema.is(PrivacySettingName)(setting) ? `privacy.${setting}` : setting;
}
