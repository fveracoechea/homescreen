import { Match } from "effect";
import { TvHostError } from "../../tv-host/main";

export function hostErrorMessage(error: Error) {
  if (!(error instanceof TvHostError)) return error.message;
  return Match.value(error.reason).pipe(
    Match.when("AppNotFound", () => "The app was not found. Retry the installation check."),
    Match.when("AppLocked", () => "The app is locked. Unlock it in TV settings, then try again."),
    Match.when("SecurityRestricted", () => "TV security restrictions prevented this request."),
    Match.when("UnsupportedAppType", () => "This app type cannot be launched."),
    Match.when("RequestDenied", () => "The TV request failed or permission was denied. Try again."),
    Match.when("InvalidResponse", () => "Invalid TV response. Try again."),
    Match.when("InvalidInstallationStatus", () => "Invalid installation response. Try again."),
    Match.when("HomeChooserMissing", () => "Home Chooser is missing."),
    Match.when("HomeChooserApiUnsupported", () => "Update Home Chooser to use this feature."),
    Match.when("BridgeFailed", () => "TV integration failed. Try again."),
    Match.when("TimedOut", () => "TV request timed out. Try again."),
    Match.when("DemoCheckFailed", () => "Simulated check failure. Installation is unknown."),
    Match.when("DemoLaunchFailed", () => "Simulated launch failure. No app was launched."),
    Match.when("UnsupportedHost", () => "This runtime does not support webOS app launches."),
    Match.exhaustive,
  );
}
