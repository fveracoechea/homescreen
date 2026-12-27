import { Schema } from "effect";

export class TvHostError extends Schema.TaggedError<
  TvHostError,
  { readonly brand: unique symbol }
>()("TvHost.TvHostError", {
  reason: Schema.Literals([
    "AppNotFound",
    "AppLocked",
    "SecurityRestricted",
    "UnsupportedAppType",
    "RequestDenied",
    "InvalidResponse",
    "InvalidInstallationStatus",
    "HomeChooserMissing",
    "HomeChooserApiUnsupported",
    "BridgeFailed",
    "TimedOut",
    "DemoCheckFailed",
    "DemoLaunchFailed",
    "UnsupportedHost",
  ]),
}) {}
