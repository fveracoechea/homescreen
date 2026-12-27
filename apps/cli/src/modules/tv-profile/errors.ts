import { Schema } from "effect";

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
    "unverified",
    "writes-disabled",
  ]),
}) {}
