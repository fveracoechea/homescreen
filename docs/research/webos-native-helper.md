# No-root webOS Home Helper: startup and C3 evidence

Research for [issue #1](https://github.com/fveracoechea/homescreen/issues/1), checked on 2026-11-13.
The owner has an LG C3 with Developer Mode and Moonlight-TV already installed.
Root, ad blocking, and debloating are not requested.
This note investigates an optional companion; it does not authorize installation or change issue #1's architecture.

## Finding

**The helper is a credible no-root route to automatic startup and Home-button routing, not merely a theoretical workaround.**
A C3 owner reported both standby wake and true AC cold boot through Developer Mode.
The source contains an on-TV persistent startup callback, a native input relay, and a controller.
No everyday computer or Home Assistant is required.
The unresolved questions concern the owner's exact firmware and the reliability of an adapted implementation.
[Owner report][owner], [startup source][startup], [edition requirements][editions].

This is not a supported replacement of LG Home's executable or a root exploit in the inspected path.
It launches a separate dashboard and intercepts input using access available to the native app on compatible firmware.
The [source audit](webos-native-helper-source.md) covers privileges, input forwarding, pairing, recovery, and reuse boundaries.

## Revision and current release

Inspected repository revision `e2c3884ba8a29aebc8efef7f8c09db5448cef90b`.
GitHub's latest published release at research time was v1.20.2, with Home Helper 0.8.4 and Home 1.18.1.
The release states that original affected-device reports still need verification.
Do not apply old successful observations to a newer artifact without qualification.
[Release v1.20.2][release], [release candidate record][candidate].

## How it starts after a full boot

1. An explicitly started controller enables its startup service.
2. It creates `com.local.nativehome.boot` through `com.palm.activitymanager/create`.
   The activity has `persist: true`, a precise `10s` interval, and a callback to the helper service's `tick` method.
3. On a later boot, the service compares its saved boot identity with the current kernel UUID and boot time.
4. If enabled, unblocked, and on a new boot, it saves the new identity before requesting a launch.
5. Application Manager launches `com.local.nativehome` with `nativeHomeAuto: true`.
   The entrypoint starts the detached controller, which requests the dashboard before starting its input worker.
6. Subsequent ticks on the same boot skip launching.

These are inspected source operations, not a guarantee about when the TV schedules them.
The callback remains periodic, but its launch decision is once per recorded boot.
Saving the identity before launch avoids an unbounded same-boot restart loop.
The trade-off is that this callback alone does not continually retry a failed launch or a later same-boot controller exit.
[Controller startup][startup], [boot identity and claim][bootstate], [service callback][service], [entrypoint][entry].

LG explicitly documents persistent Activity Manager activities as surviving device reboots.
This explains the mechanism without a systemd boot hook or an external server.
LG also documents service-launch callbacks and permission-denied errors; API documentation alone does not prove a particular package's access on this C3.
The activity's `foreground` flag is scheduling priority, not proof that the dashboard is the first visible screen.
[Official Activity Manager reference][activity].

There is an important support boundary.
In an October 2025 LG developer-forum reply, `narae0.kim` states that ordinary app/service startup is user-initiated, not a general service-on-boot facility.
That answer and the low-level persistent-activity documentation do not establish identical access for native helpers and ordinary packaged JavaScript services.
The helper's observed mechanism therefore must not be advertised as a supported consumer-app autostart contract.
[LG forum answer][bootforum].

The installer also attempts EIM `addDevice` registration for the dashboard as an early-restored input.
It explicitly treats a missing reply as unconfirmed, not successful registration.
If registration is denied or unavailable, the periodic callback remains the fallback.
EIM registration is not evidence of an arbitrary default-Home API.
[Source configuration script][configure].

## Standby wake is a different path

The once-per-boot callback does not detect an ordinary same-boot standby wake.
The running controller separately observes power and foreground-app state.
On a recognized resume, it queues a dashboard launch, unless Home control is disabled, an intentional LG visit is active, or the controller is stopping.
If input devices disappear during power-off, it can reopen them after settled Active with a 1.5-second delay.
[Power handling][wake], [power-state policy][power].

The recovery window is bounded to 30 seconds with at most two further launches when LG Home remains foreground.
A real app becoming foreground cancels that recovery, so it should not keep pulling the owner out of a chosen app.
Tests cover these decisions with a simulated controller environment; they are not physical wake measurements.
[Resume decisions][resume], [controller test cases][resumetests].

## What C3 owners and maintainers actually checked

| Evidence | Configuration | Observed result | Limit |
| --- | --- | --- | --- |
| Owner issue #495 | OLED77C34LA, firmware 43.21.96, SDK 11.2.0, active Developer Mode, Helper 0.8.0 | Short Home, triple Home, arrows, volume, pointer, wheel, standby/wake, and AC cold boot passed | An older release; installation/removal problems also occurred. |
| Owner update to #495 | Same C3, Helper 0.8.2 | Home worked without manual Start Helper; app Exit returned to CYTV | Status/control queries were rejected despite physical routing working. |
| Owner follow-up in #505 | Same C3, fresh v1.19.0, Helper 0.8.3 | Short Home, app Exit, Home toggle, and refreshed inventory worked | Upgrade over older state had failed; direct helper status still showed rejection. No new cold-boot result was claimed. |
| Maintainer preliminary QA, November 5 | OLED55C3RLA, firmware 43.21.71, SDK 11.2.0, Helper 0.7.1 | Wake returned Home in about 5–10 seconds; AC cold boot started Helper and Home in about 30 seconds | Already rooted TV using Root SSH, with Root routing off; not stock Developer Mode provisioning. |
| Maintainer compatibility QA, November 8 | Same C3, Helper 0.8.0, controller UID 5431 | Physical short Home and persistent triple-Home escape passed | Explicitly excluded fresh Developer Mode, standby/cold boot, and playback-audio acceptance. |
| Latest release acceptance | Same maintainer C3, Helper 0.8.4 | No-root install/restore/removal and network Home checked over saved Root SSH | Latest release's physical remote/audio checks primarily exercised Root; not new stock-Developer-Mode cold-boot proof. |

Sources: [#495 and owner cold-boot confirmation][owner], [#495 upgrade confirmation][ownerupdate], [#505 fresh-install follow-up][fresh], [November 5 QA][preliminary], [November 8 QA][compat], [v1.20.2 ledger][ledger].

The latest ledger records an initial network-Home attempt that opened No-root briefly but did not hold it for one second.
A later independent check with Helper running held the dashboard.
Do not reduce that record to an unconditional first-attempt startup pass.

The strongest match for this owner's setup is the Developer Mode C3 report, not the maintainer's rooted-TV installation.
It provides evidence that root is not intrinsically required for the behavior.
It does not certify our C3, the newest helper, or a fork pointed at Homescreen.
Ignore contradictory model-year/marketing-version shorthand; the reports' firmware and SDK fields identify their actual tested configurations.

## Reliability and recovery concerns

- Startup is automatic, not necessarily immediate.
  A reported two-second loading screen on one C3 and approximately 30-second preliminary cold startup on another are not a universal budget.
- The C3 owner encountered failed reinstall/removal and stale operation records.
  Some fixes shipped later, but the report does not prove current cleanup on every Developer Mode jail.
- A working Home button can coexist with rejected status queries.
  Physical routing, process state, broker access, and UI status must be verified separately.
- Persistent emergency Stop deliberately prevents automatic startup.
  Current instructions require three released Home presses within two seconds, then an explicit Start Helper action to resume.
- Turning the Home-routing toggle Off is not persistent Stop.
  The relay still grabs and forwards input, and the disabled filter passes Home before recognizing triple-Home escape.
  A reuse experiment needs a clear independent Stop action, not a toggle labelled as though it releases input.
- Developer Mode expiry can remove sideloaded apps.
  Automatic renewal remains an optional Beta, not a reason to stop monitoring the official timer.

[Owner issues][owner], [fresh-install follow-up][fresh], [recovery instructions][recovery], [installation requirements][install].
The [source audit](webos-native-helper-source.md#stop-watchdogs-release-and-limits) verifies the distinction between routing Off, Stop, and input release.

The removal issue #472 was still open when checked.
Its original report concerned a C5, with an affected C3 owner commenting later.
v1.20.1 and v1.20.2 contain further cleanup changes, but a shipping notice is not an affected-owner success report.
Do not copy that owner's manual state-deletion workaround into our installation plan.
[Removal issue and follow-ups][removal], [release notes][release].

## What this means for Homescreen

The answer to the startup question is stronger than the earlier Home Assistant-only suggestion.
There is an on-TV no-root startup mechanism to investigate.
Home Assistant remains optional, rather than a required startup dependency.

Separate two possible experiments:

1. **Startup only:** investigate a small packaged JavaScript service using persistent Activity Manager scheduling to launch Homescreen once per boot.
   This is an inference from LG's documented API and the helper's boot service, not an already tested Homescreen implementation.
   It may avoid the C input relay entirely if the goal is only automatic opening; standby wake still needs a separate policy.
   The ordinary service's ability to register and receive that callback is an explicit feasibility gate because LG's forum guidance does not promise it.
2. **Startup plus Home button:** adapt the controller, relay, boot service, and recovery controls as a separate optional companion.
   This changes issue #1's current no-Home-takeover boundary and needs an explicit scope decision before implementation.

The released helper is not a generic launcher-target plugin.
Do not assume installing its IPK beside Homescreen is enough; dashboard identity and control integration need review.
The [source audit](webos-native-helper-source.md) identifies the coupling and the code worth reusing.
The narrow reusable code is MIT-licensed, but hardcoded app identities, broker authorization, and shared paths require coordinated changes.
Retain heartbeat, input cleanup, persistent Stop, and explicit resume when adapting it.
Removing SSAP also removes upstream's current standby/app-exit monitoring, not just its app inventory.

My recommendation is to investigate the startup-only service first if startup is the only required change.
If replacing the Home-button destination is also required, the native helper merits a controlled device experiment rather than dismissal as impossible.
Keep the original dashboard independently launchable and retain a Quick Access fallback.
Do not install the full cleanup product, change firmware, alter AdGuard, or add root to validate this idea.

## Proposed device acceptance

No device work occurred during this research.
Before a separately approved installation, record firmware, SDK, TV Node version, ARM32 userland, and the remote model.
The installer verifies ARM32 from `/bin/sh`'s ELF header rather than trusting `uname` alone, then checks Node 0.10.15+ and conflicting routing.
Moonlight-TV working is useful context, not proof that the relay can access both required remote devices.
[Installer preflight][preflight], [source audit](webos-native-helper-source.md).

Accept startup, Home routing, and recovery separately:

1. Confirm a single launch after a true boot with the computer and HA unavailable.
2. Confirm ordinary standby/wake from streaming, Moonlight-TV, and HDMI gaming without an endless redirect.
3. If input interception is enabled, exercise every remote control and measure held-key responsiveness and gaming effects.
4. Confirm persistent emergency Stop, explicit re-enable, and recovery when the network or pairing fails.
5. Measure time to usable favorites, helper CPU/RAM, and idle callback cost on the actual C3.
6. Verify uninstall removes the activity, EIM registration if added, services, processes, and owned state while preserving other sideloaded apps.

Source inspection and owner reports cannot substitute for those measurements.
This research executed no upstream code, build, installer, TV command, or credential read.

[release]: https://github.com/Razdva122/clean-your-tv-lg-webos/releases/tag/v1.20.2
[candidate]: https://github.com/Razdva122/clean-your-tv-lg-webos/pull/596
[startup]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L1157-L1218
[service]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/service/service.js#L81-L129
[bootstate]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/service/boot-state.js
[entry]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/helper-entry.js
[activity]: https://webostv.developer.lge.com/develop/references/activity-manager
[bootforum]: https://forum.webostv.developer.lge.com/t/start-service-on-boot/27945/2
[configure]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/scripts/configure-tv.sh#L50-L72
[wake]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L1327-L1378
[power]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/power-policy.js
[resume]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L1092-L1139
[resumetests]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/tests/controller-resume-home.cjs#L189-L359
[owner]: https://github.com/Razdva122/clean-your-tv-lg-webos/issues/495
[ownerupdate]: https://github.com/Razdva122/clean-your-tv-lg-webos/issues/495#issuecomment-6803896179
[fresh]: https://github.com/Razdva122/clean-your-tv-lg-webos/issues/505#issuecomment-6830689019
[preliminary]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/history/2026-11-05-noroot-tv-acceptance.md
[compat]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/history/2026-11-08-helper-0.8.0-compatibility.md
[ledger]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/history/2026-11-13-release-1.20.2-rc2-verification.md
[removal]: https://github.com/Razdva122/clean-your-tv-lg-webos/issues/472
[recovery]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/RECOVERY.md
[install]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/INSTALL.md
[editions]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/EDITIONS.md
[preflight]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/cytv/operations.py#L599-L652
