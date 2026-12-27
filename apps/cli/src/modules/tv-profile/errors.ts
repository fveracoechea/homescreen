import { Schema } from "effect";

export class ProfileInputFailed extends Schema.TaggedError<
  ProfileInputFailed,
  { readonly brand: unique symbol }
>()("TvProfile.ProfileInputFailed", {
  reason: Schema.Literals(["unreadable-profile", "invalid-profile"]),
}) {}
