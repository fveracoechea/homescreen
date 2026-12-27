import { Ssh } from "../ssh/main";
import type { PrivacySettingName } from "./schemas";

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
  typeof PrivacySettingName.Type,
  (typeof systemSettings)[keyof typeof systemSettings] | null
>;

export function nativePrivacySetting(setting: typeof PrivacySettingName.Type) {
  return privacySettings[setting];
}
