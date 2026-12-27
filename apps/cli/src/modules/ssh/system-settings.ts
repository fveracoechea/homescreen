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
} as const;

export type SystemSettingKey = keyof typeof systemSettings;

export function isSystemSetting(probe: string): probe is SystemSettingKey {
  return Object.hasOwn(systemSettings, probe);
}

export function readSystemSetting(setting: SystemSettingKey) {
  const { category, key } = systemSettings[setting];
  const request = JSON.stringify({ category, keys: [key] });
  return (
    `test "$(id -u)" = 0 || exit 46; ` +
    `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
    `luna://com.webos.settingsservice/getSystemSettings '${request}'`
  );
}
