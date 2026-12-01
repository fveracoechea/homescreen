import { Match } from "effect";
import type { EditFailure } from "../edit-failure";

export function editFailureMessage(error: EditFailure) {
  return Match.valueTags(error, {
    InvalidFavorite: () =>
      "Display name must be 1-80 characters; App ID must be 1-256 characters without spaces or control characters.",
    AlreadyPinned: () => "That App ID is already pinned.",
    SupportedAppAlreadyPinned: () => "That supported app is already pinned.",
    PinLimitReached: ({ limit }) => `You can pin at most ${limit} apps.`,
    CustomAppRemoved: () => "This custom app was removed. Cancel and add it again.",
    AppIdInUse: () => "That App ID already belongs to an app. Choose a different ID.",
    CustomAppLimitReached: ({ limit }) =>
      `You can save at most ${limit} custom apps. Delete one first.`,
    NotPinned: () => "That app is no longer pinned.",
    CannotMove: () => "That app cannot move any further.",
    UnsupportedTarget: () => "Choose a supported launch target.",
  });
}

export const preferenceWarnings = {
  ReadFailed:
    "Saved pinned apps could not be read. Starting empty; an explicit edit can replace them.",
  WriteFailed: "Changes are not saved. Editing still works; the next edit will retry saving.",
};
