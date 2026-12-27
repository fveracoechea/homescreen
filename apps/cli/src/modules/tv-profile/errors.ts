import { Schema } from "effect";
import { JournalFailed } from "../recovery-journal/main";
import { InspectionFailed, SettingWriteFailed } from "../web-os/main";
import { SettingPath } from "./setting-path";

export class ProfileInputFailed extends Schema.TaggedError<
  ProfileInputFailed,
  { readonly brand: unique symbol }
>()("TvProfile.ProfileInputFailed", {
  reason: Schema.Literals(["unreadable-profile", "invalid-profile"]),
}) {}

export class ChangeFailed extends Schema.TaggedError<
  ChangeFailed,
  { readonly brand: unique symbol }
>()("TvProfile.ChangeFailed", {
  reason: Schema.Literals([
    "review-required",
    "required-setting",
    "unsafe-observation",
    "stale-precondition",
    "conflict",
    "unverified",
    "writes-disabled",
    "reboot-unverified",
    "no-verified-settings",
  ]),
}) {}

const Progress = Schema.Struct({
  setting: SettingPath,
  status: Schema.Literals(["verified", "uncertain", "untouched"]),
});

export type ExecutionProgress = typeof Progress.Type;

const ExecutionCause = Schema.Union([
  ChangeFailed,
  JournalFailed,
  InspectionFailed,
  SettingWriteFailed,
]);

export type ExecutionCause = typeof ExecutionCause.Type;

export class ExecutionFailed extends Schema.TaggedError<
  ExecutionFailed,
  { readonly brand: unique symbol }
>()("TvProfile.ExecutionFailed", {
  failure: ExecutionCause,
  progress: Schema.Array(Progress),
}) {}
