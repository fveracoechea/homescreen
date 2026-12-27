import { Schema } from "effect";
import { PrivacySettingName } from "../web-os/main";
import type { Preference } from "./plan";

const Choice = Schema.Union([
  Schema.Boolean,
  Schema.Struct({ value: Schema.Boolean, required: Schema.Boolean }),
]);

export const Privacy = Schema.Struct({
  promotions: Schema.optionalKey(
    Choice.annotate({
      description: "Home and live promotions, advertising cookies, Welcome and Sports Alert.",
    }),
  ),
  recommendations: Schema.optionalKey(Choice.annotate({ description: "Content recommendations." })),
  contentRecognition: Schema.optionalKey(
    Choice.annotate({ description: "Viewing recognition (Live Plus)." }),
  ),
  handsFreeVoice: Schema.optionalKey(
    Choice.annotate({
      description: "Only manage hands-free activation if separate from microphone dictation.",
    }),
  ),
  homePromotion: Schema.optionalKey(
    Choice.annotate({
      description: "Manage Home Promotion independently of the promotions group.",
    }),
  ),
  adCookie: Schema.optionalKey(
    Choice.annotate({
      description: "Manage advertising cookies independently of the promotions group.",
    }),
  ),
  livePlus: Schema.optionalKey(
    Choice.annotate({ description: "Manage Live Plus independently of contentRecognition." }),
  ),
});

export function privacyPreferences(privacy: typeof Privacy.Type): Preference[] {
  const { promotions, homePromotion, adCookie, livePlus, contentRecognition } = privacy;
  const choices = {
    promotions: homePromotion ?? promotions,
    adCookie: adCookie ?? promotions,
    livePlus: livePlus ?? contentRecognition,
    welcomeFeature: promotions,
    sportsAlarm: promotions,
    livePromotion: promotions,
    webOSPromotionVideo: promotions,
    promotionStreamer: promotions,
    contentRecommendation: privacy.recommendations,
    handsFreeVoice: privacy.handsFreeVoice,
  } satisfies Record<typeof PrivacySettingName.Type, typeof Choice.Type | undefined>;

  const managed: Preference[] = [];
  for (const setting of PrivacySettingName.literals) {
    const choice = choices[setting];
    if (choice === undefined) continue;
    managed.push({
      setting,
      desired: typeof choice === "boolean" ? choice : choice.value,
      required: typeof choice !== "boolean" && choice.required,
    });
  }
  return managed;
}
