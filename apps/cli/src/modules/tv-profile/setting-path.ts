import { Schema } from "effect";
import { PreloadSettingName, PrivacySettingName, type SettingName } from "../web-os/main";

export const SettingPath = Schema.Union([
  Schema.TemplateLiteral(["privacy.", PrivacySettingName]),
  PreloadSettingName,
]);

export function settingPath(setting: typeof SettingName.Type): typeof SettingPath.Type {
  return Schema.is(PrivacySettingName)(setting) ? `privacy.${setting}` : setting;
}
