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

export function homeChooserFailure(reply: Record<string, unknown>) {
  const { returnValue, errorCode, errorText } = reply;
  if (returnValue !== false) return new TvHostError({ reason: "InvalidResponse" });
  if (errorCode === "timeout") return new TvHostError({ reason: "TimedOut" });
  const details = typeof errorText === "string" ? errorText : "";
  if (errorCode === "ServiceUnknown" || /serviceunknown|service does not exist/i.test(details))
    return new TvHostError({ reason: "HomeChooserMissing" });
  if (errorCode === "UnknownMethod" || /unknown method|method does not exist/i.test(details))
    return new TvHostError({ reason: "HomeChooserApiUnsupported" });
  return new TvHostError({ reason: "RequestDenied" });
}
