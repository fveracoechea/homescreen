import { Schema } from "effect";
import { SettingName } from "../web-os/main";
import type { JournalState, RecoverySettings, ReviewedOperation } from "./state";

interface Change {
  readonly setting: ReviewedOperation["setting"];
  readonly action: "apply" | "restore";
  readonly before: boolean;
  readonly target: boolean;
}

function stage(state: JournalState, change: Change): JournalState {
  const { setting, action, before, target } = change;
  const previous = state.settings[setting];
  const pending = previous?.pending;
  const verified =
    pending?.action === "apply" && pending.target === before
      ? before
      : (previous?.verified ?? null);
  return {
    ...state,
    settings: {
      ...state.settings,
      [setting]: {
        original: previous?.original ?? before,
        verified,
        pending: { action, before, target },
      },
    },
  };
}

function verify(state: JournalState, change: Change): JournalState {
  const { setting, action, before, target } = change;
  const { settings, review } = state;
  const previous = settings[setting];
  if (!previous && Schema.is(SettingName)(setting)) return state;
  const pending = previous?.pending;
  const isApplied =
    action === "apply" || (pending?.action === "apply" && pending.target === target);
  return {
    ...state,
    review:
      action === "apply" && review
        ? {
            ...review,
            settings: review.settings.map((operation): ReviewedOperation =>
              operation.setting === setting
                ? { ...operation, observation: { status: "available", value: target } }
                : operation,
            ),
          }
        : review,
    settings: {
      ...settings,
      [setting]: {
        original: previous?.original ?? before,
        verified: isApplied ? target : (previous?.verified ?? null),
        pending: null,
      },
    },
  };
}

function reconcile(settings: RecoverySettings, setting: Change["setting"], current: boolean) {
  const entry = settings[setting];
  if (!entry?.pending) return settings;
  const { action, target } = entry.pending;
  return {
    ...settings,
    [setting]: {
      ...entry,
      verified: action === "apply" && current === target ? target : entry.verified,
      pending: null,
    },
  };
}

export const changes = { stage, verify, reconcile };
