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

export class HomePromotionWriteFailed extends Schema.TaggedError<
  HomePromotionWriteFailed,
  { readonly brand: unique symbol }
>()("WebOs.HomePromotionWriteFailed", {
  reason: Schema.Literal("write-unconfirmed"),
}) {}
