# A no-root homescreen for the LG C3

Research for [issue #1](https://github.com/fveracoechea/homescreen/issues/1), checked on 2026-11-13.
The owner already enabled Developer Mode and installed custom apps, including Moonlight-TV.
The owner prefers no root.
The owner already runs AdGuard on the home network and does not need ad-blocking work.
These are owner-reported facts, not results from a device inspection.

## Conclusion

Keep issue #1's packaged webOS dashboard approach.
Borrow the simple launcher experience from CleanYourTV and dumbtv, not their Android cleanup scripts.
The most important remaining check is a convenient return path after opening another app.
Test a Quick Access number shortcut before adding recommendations or Home Assistant controls.

The [native-helper follow-up](webos-native-helper.md) found a Developer Mode C3 owner report confirming standby wake and AC cold boot.
Its on-TV startup service uses persistent Activity Manager scheduling, so Home Assistant is not the only no-root startup option.
Home-button interception remains a separate native-input experiment, not part of issue #1's approved normal-app architecture.

A normal dashboard does not replace LG Home or intercept the system Home button.
LG documents Home as a system action, while the public Application Manager exposes app launch and installation checks.
Developer Mode is an installation and testing channel, not evidence of system privileges.
[LG remote behavior][remote], [Application Manager][apps], [Developer Mode][devmode].

## What transfers

| Capability | No-root C3 approach | Evidence and remaining limit |
| --- | --- | --- |
| Clean, ad-free dashboard UI | Local packaged web app with favorites first | LG supports packaged HTML/CSS/JavaScript apps; responsiveness needs a C3 measurement. [App types][types] |
| Favorite app shortcuts | Launch known app IDs through Application Manager | `launch` and `getAppLoadStatus` are public APIs; validate streaming apps and Moonlight-TV on this TV. [Application Manager][apps] |
| Return from another app | Try a long-press number shortcut through Quick Access | LG documents number shortcuts, but eligibility and behavior of our sideloaded dashboard remain untested. [Quick Access][quickaccess] |
| Launch after power-on | Optional HA automation or an on-TV startup companion | The [native-helper follow-up](webos-native-helper.md) verifies a persistent callback implementation and C3 owner reports; Homescreen integration remains untested. |
| Take over Home | Not part of the supported-app approach | The remote's Home action opens LG Home. [LG remote behavior][remote] |
| Disable manufacturer packages | Do not port Android `pm` or ADB scripts | Neither reference project's Android cleanup is a webOS deployment mechanism. See the upstream notes below. |
| Ad blocking | Already handled by the owner's network AdGuard | No DNS filter installation, blocklist change, or TV privacy cleanup is requested. |
| Recommendations and HA actions | Keep issue #1's separate data modules and authenticated companion proposal | These are existing project requirements, not capabilities established by installing an Android launcher. [Issue #1][issue] |

Source-level comparisons are in [CleanYourTV upstream](cleanyourtv-upstream.md) and [dumbtv upstream](dumbtv-upstream.md).
Their APK sizes and native Android implementations are not webOS browser memory or latency measurements.
Nothing here justifies changing the React proposal or extrapolating our desktop Preact results to the C3.
[Existing framework experiment](https://github.com/fveracoechea/homescreen/blob/prototype/react-preact-benchmark/docs/research/react-preact.md).

## Interface ideas worth adapting

These are proposals for Homescreen, not new requirements or implementation decisions:

- Make a compact favorites dock the first usable section, including Moonlight-TV.
- Use a clear focus highlight and optional short transitions instead of video backgrounds or expensive blur.
- Let the focused favorite show its name and artwork without waiting for remote data.
- Keep TMDB poster rows below favorites, with cached results and independent failure states.
- Keep a few explicit HA actions, such as a movie-night scene, separate from app launching.
- Start with curated favorites rather than an automatic app library that depends on undocumented enumeration.

Preserve pointer interaction as well as directional navigation.
An Android D-pad interaction does not establish Magic Remote compatibility.
The upstream notes identify the concrete Android rendering and focus implementations; LG documents the additional input-mode requirements.
[Remote input][remote].

LG documents 1920×1080 graphics for UHD web apps, separately from 4K video playback.
Start with that UI target rather than assuming the panel requires a 4K dashboard canvas.
[Supported app resolution](https://webostv.developer.lge.com/develop/specifications/app-resolution).

## The return path is the feasibility check

LG documents assigning apps to long-press number buttons 1 through 8.
Hold 0 to edit the assignments.
That gives us a supported shortcut mechanism to investigate instead of trying to remap Home.
LG does not establish that every sideloaded app is eligible or that the shortcut works in every foreground mode.
[Quick Access guide][quickaccess].

Before writing another prototype, try assigning Moonlight-TV to an unused number on the existing C3.
Then try the shortcut from another app and an HDMI input.
This checks the remote workflow with an already installed custom app.
It does not prove that a future packaged dashboard is eligible; repeat the test with that dashboard.

Moonlight-TV v1.6.36 declares a native app and sets its webOS app ID to `com.limelight.webos`.
That is a source-backed candidate for the launch check, not confirmation of the owner's installed build or its launch permissions.
[Moonlight manifest](https://github.com/mariotaku/moonlight-tv/blob/v1.6.36/deploy/webos/appinfo.json), [Moonlight build configuration](https://github.com/mariotaku/moonlight-tv/blob/v1.6.36/CMakeLists.txt).

If Quick Access works, the proposed daily flow is:

1. Hold the assigned number to open Homescreen.
2. Select a favorite to launch its app.
3. Hold the same number to return to Homescreen.

Do not assume Back in Netflix, Moonlight-TV, or another app returns to our dashboard.
Our app controls its own Back handling, not another app's navigation.
LG documents platform-managed Back behavior and exit confirmation on recent webOS versions.
[Back behavior][back].

If Quick Access rejects the dashboard, test an LG Home favorite and an explicit HA launch action as fallbacks.
If neither is convenient enough, report that limitation before building the full interface.
Do not add a background loop that repeatedly forces Homescreen into the foreground.
That would interfere with playback, gaming, settings, and intentional Home use.
This is a product recommendation, not a measured failure of a particular implementation.

### No-root Home interception exists as a separate experiment

Do not read the normal-app limitation as proof that every no-root technique is impossible.
The Razdva122 webOS fork reports no-root C3 configurations and ships a native Home Helper alongside its dashboard.
Its C relay opens Magic Remote input devices, grabs one source, filters Home, and forwards other events.
It includes heartbeat-based release and emergency escape behavior.
That is input-device interception, not a public web-app Home-remapping API.
[Pinned relay source](https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/relay.c), [compatibility reports and limits](https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/COMPATIBILITY.md).

Its reports do not establish compatibility with the owner's exact C3 firmware, remote, standby behavior, or recovery path.
The project documents local networking, pairing, and Developer Mode dependencies.
This is a relevant no-root alternative if taking over Home later becomes a requirement.
It remains outside issue #1 and is not recommended for installation by this research.
Quick Access should be tested first because it avoids a native input grab.
The [upstream note](cleanyourtv-upstream.md#what-the-linked-webos-projects-actually-do) compares the helper with external watchers and rooted ports.
The [detailed follow-up](webos-native-helper.md) examines startup, later C3 reports, and a smaller startup-only alternative.

## Home Assistant is optional convenience

HA's LG integration exposes app/input sources and documents a power-on automation using `media_player.select_source`.
Its implementation builds sources from the paired client's app/input data and launches the selected app ID.
That does not imply a packaged webOS app can enumerate all installed apps through LG's public Luna API.
These are different interfaces with different permissions.
[HA integration][ha], [pinned HA implementation][hasource], [public Application Manager][apps].

Validate whether the dashboard appears in HA's `source_list` after installation.
If it does not, separately test the paired command interface with its known app ID.
Do not promise either behavior before a device test.
Power-on automation must tolerate network readiness and unavailable services without becoming a recurring foreground takeover.
Favorites should still launch locally when HA or the companion backend is down, as issue #1 requires.

LG's Power On Screen setting selects Home or a recent external input on the documented 2023/2024 models.
It is not a documented arbitrary-app autostart setting.
Do not describe disabling Home Auto Launch as making our dashboard the default Home.
Firmware, region, and Quick Start settings affect the available behavior.
[LG startup settings][startup].

## What not to port

Ad blocking is already handled by the owner's home-network AdGuard.
Do not install another filter, modify blocklists, or add privacy cleanup to this project.
Android package-disable scripts and firmware-update blocking are also outside the requested dashboard work.
The reference projects remain useful for interface and interaction ideas without adopting their cleanup features.

## Next device validation

These are proposed checks, not completed work.
Developer Mode installation and account setup are intentionally omitted because the owner already completed them.

1. Record installed webOS version, firmware, and packaged-app `navigator.userAgent`.
   LG maps webOS 23 to Chromium 94, 24 to 108, 25 to 120, and 26 to 132.
   Do not choose the target from the C3 model year. [Engine table][engine].
2. Try a Quick Access assignment with the existing Moonlight-TV installation.
3. In a separately authorized minimal packaged dashboard, check and launch Moonlight-TV and one streaming app by their actual IDs.
4. Assign that dashboard to Quick Access and repeat the launch/return cycle from streaming, gaming, and HDMI.
5. Measure cold launch, resume, first usable favorites, held-arrow navigation, and pointer-to-directional transitions.
6. If HA convenience is wanted, test dashboard source discovery and a single power-on launch automation.
7. Repeat with HA/backend unavailable and after a TV reboot.

On hide, stop unnecessary refresh and subscriptions; restore focus and refresh stale data on return.
LG documents visibility and relaunch events for this lifecycle.
Support both pointer and directional input; LG explicitly requires 5-way support.
[Lifecycle][lifecycle], [remote input][remote].

Keep LG's normal OLED screensaver protection unless a specific requirement justifies another supported policy.
Do not copy a permanent static clock or suppress idle protection merely to resemble an Android launcher.
[LG screensaver policy][screensaver].

Developer Mode still expires even though installation already works.
LG says apps installed through that channel are removed when Developer Mode is disabled.
Use the owner's existing renewal process, but record it as an operational dependency.
[Developer Mode][devmode].

## Verification boundary

This research inspected upstream source and first-party documentation.
No connection to the C3, package change, DNS change, root attempt, or firmware change occurred.
No new prototype or production application was requested or created.
Moonlight-TV installation and enabled Developer Mode are owner-reported, not independently checked here.
The LG e-guide HTTPS fetch failed; the support and developer pages cited below supplied the relevant claims instead.
Issue #1's architecture remains unchanged.

[issue]: https://github.com/fveracoechea/homescreen/issues/1
[apps]: https://webostv.developer.lge.com/develop/references/application-manager
[remote]: https://webostv.developer.lge.com/develop/guides/magic-remote
[quickaccess]: https://www.lg.com/uk/lg-experience/lg-lab/magic-remote-user-guide/
[devmode]: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
[types]: https://webostv.developer.lge.com/develop/getting-started/web-app-types
[ha]: https://www.home-assistant.io/integrations/webostv/
[hasource]: https://github.com/home-assistant/core/blob/388b3c0f0c6e47217650199b5c693a5b32178e99/homeassistant/components/webostv/media_player.py
[back]: https://webostv.developer.lge.com/develop/guides/back-button
[startup]: https://www.lg.com/us/support/help-library/lg-tv-how-to-set-the-default-input--20153711388714
[engine]: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
[lifecycle]: https://webostv.developer.lge.com/develop/guides/app-lifecycle-management
[screensaver]: https://webostv.developer.lge.com/develop/guides/screensaver
