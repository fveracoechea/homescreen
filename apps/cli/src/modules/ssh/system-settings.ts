import { Schema } from "effect";

export const systemSettings = {
  homePromotion: { category: "general", key: "homePromotion" },
  adCookie: { category: "general", key: "adCookie" },
  welcomeFeature: { category: "general", key: "welcomeFeature" },
  sportsAlarm: { category: "general", key: "sportsAlarm" },
  livePromotion: { category: "option", key: "livePromotion" },
  webOSPromotionVideo: { category: "option", key: "webOSPromotionVideo" },
  promotionStreamer: { category: "option", key: "promotionStreamer" },
  livePlus: { category: "option", key: "livePlus" },
  contentRecommendation: { category: "other", key: "contentRecommendation" },
  automaticUpdate: { category: "support", key: "automaticUpdate" },
} as const;

export type SystemSettingKey = keyof typeof systemSettings;

export type SystemSettingCategory = (typeof systemSettings)[SystemSettingKey]["category"];

export const HostFingerprint = Schema.String.check(Schema.isPattern(/^SHA256:[A-Za-z0-9+/]{43}$/));

export function isSystemSetting(probe: string): probe is SystemSettingKey {
  return Object.hasOwn(systemSettings, probe);
}

const settingsCommand =
  `test "$(id -u)" = 0 || exit 46; ` +
  `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
  `luna://com.webos.settingsservice/`;

export function readSystemSetting(setting: SystemSettingKey) {
  const { category, key } = systemSettings[setting];
  return readSystemSettings(category, [key]);
}

export function readSystemSettings(
  category: SystemSettingCategory,
  keys: readonly SystemSettingKey[],
) {
  const request = JSON.stringify({ category, keys });
  return `${settingsCommand}getSystemSettings '${request}'`;
}

export function writeSystemSetting(setting: SystemSettingKey, value: boolean) {
  const { category, key } = systemSettings[setting];
  const request = JSON.stringify({ category, settings: { [key]: value ? "on" : "off" } });
  return `${settingsCommand}setSystemSettings '${request}'`;
}
