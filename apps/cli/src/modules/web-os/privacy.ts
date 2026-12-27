import { Ssh } from "../ssh/main";
import type { SettingName } from "./schemas";

const { systemSettings } = Ssh;

const privacySettings = {
  promotions: systemSettings.homePromotion,
  adCookie: systemSettings.adCookie,
  livePlus: systemSettings.livePlus,
  welcomeFeature: systemSettings.welcomeFeature,
  sportsAlarm: systemSettings.sportsAlarm,
  livePromotion: systemSettings.livePromotion,
  webOSPromotionVideo: systemSettings.webOSPromotionVideo,
  promotionStreamer: systemSettings.promotionStreamer,
  contentRecommendation: systemSettings.contentRecommendation,
  handsFreeVoice: null,
} as const satisfies Record<
  typeof SettingName.Type,
  (typeof systemSettings)[keyof typeof systemSettings] | null
>;

export function nativePrivacySetting(setting: typeof SettingName.Type) {
  return privacySettings[setting];
}
