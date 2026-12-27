import { Schema } from "effect";

export class InspectionFailed extends Schema.TaggedError<
  InspectionFailed,
  { readonly brand: unique symbol }
>()("WebOs.InspectionFailed", {
  reason: Schema.Literals([
    "unreachable",
    "host-verification",
    "unauthorized",
    "insufficient-access",
    "timeout",
    "invalid-response",
    "ssh-failed",
    "device-identity",
  ]),
}) {}

export class SettingWriteFailed extends Schema.TaggedError<
  SettingWriteFailed,
  { readonly brand: unique symbol }
>()("WebOs.SettingWriteFailed", {
  reason: Schema.Literal("write-unconfirmed"),
}) {}
