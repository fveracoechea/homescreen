# dumbtv upstream analysis for Homescreen

Checked on 2026-11-13 for the CleanYourTV comparison and the no-root LG C3 planning work.
The C3 already has Developer Mode, Moonlight-TV, and network AdGuard.
This note proposes no installation, debloating, filtering, root access, or change to issue #1.
It supports the separate [LG C3 synthesis](no-root-lg-c3.md), not a platform feasibility verdict.

## Revision and evidence limits

- dumbtv HEAD was [`28828203b9f35796d0c8fb86f0ddf1b0a55f99cc`][revision], committed on 2026-11-07.
- Inspection covered the actual installer, shell helpers, launcher manifest, Java sources, tests, and device catalog.
- No device commands, installation, builds, benchmarks, or runtime tests were performed.
- Code establishes implemented mechanisms, not their success on every firmware or their availability on webOS.
- Device reports and README timings below remain upstream reports, not independently reproduced measurements.

## What dumbtv actually contains

dumbtv combines host-side ADB cleanup scripts with its own Android launcher, `tv.dumbtv.home`.
The launcher can be installed independently of the cleanup scripts. [Launcher documentation][launcher-doc]
Its application code uses Java and Android Views, not HTML, a WebView, React, or Preact. [Build script][build], [tile source][tile]
The build uses SDK tools directly, without Gradle or external libraries, with default minimum API 25 and target API 28. [Build script][build]

## HOME takeover, by Android generation

Amazon's launcher stays installed and protected.
The installer still tries `set-home-activity`, but the actual Fire OS takeover uses the mechanisms below. [Installer][install]
There is no launcher-package disable in this takeover path.
The cleanup script also checks a never-disable policy before changing packages. [Debloat script][debloat]

| Path | Implementation inspected | Conditions and limits |
| --- | --- | --- |
| Fire OS 7/8, normally API 28/30 | `Guard` accessibility service watches Amazon's `HomeActivity_vNext`; an accessibility overlay covers it; an alarm `PendingIntent` launches dumbtv. | Requires a bound accessibility service and installer-written alarm settings. This is redirection after Amazon HOME appears, not interception of the HOME key. |
| Fire OS 6, normally API 25 | `Keeper` foreground service polls UsageStats every 250 ms and moves an existing dumbtv task to the front. | Requires usage access and task reordering. An alarm provides the first-start fallback before a task exists. |
| Newer Android builds using `Guard` | API 31+ changes alarm configuration through DeviceConfig; API 34 adds a 300 ms post-draw launch delay. | Source contains compatibility work, not evidence of universal future Fire OS support. |

Sources: [Guard][guard], [Keeper][keeper], [alarm helper][alarm], [installer][install].
The installer selects `Keeper` below API 28, but `Keeper.start()` itself returns at API 26+.
The implemented old-device service therefore targets actual API 25 Fire OS 6, not arbitrary API 26/27 televisions. [Keeper][keeper]

`Guard` listens for window-state changes and matches a specific Amazon activity class.
It does not register an accessibility HOME-key filter. [Service configuration][guard-config], [Guard][guard]
Its exact alarm avoids the launch delay described by upstream; the installer sets system-wide `min_futurity=0`.
API 30 and earlier use global settings; API 31+ use DeviceConfig, with a warning if the write fails. [Alarm helper][alarm]
The overlay becomes visible before launch to satisfy background-activity restrictions, then disappears when the home screen appears or a timeout expires. [Guard][guard]

`install.sh` grants usage access for the old path, enables accessibility for the newer path, and exempts the launcher from Doze.
It also attempts vendor `AUTO_START` app-ops and checks whether the accessibility service actually binds. [Installer][install]
If firmware authorizes only Amazon-trusted accessibility services, the newer path explicitly reports that HOME cannot be taken over.
It then removes the guard and alarm changes, leaving the launcher as an ordinary installed app. [Installer][install]

### Does this contradict CleanYourTV?

CleanYourTV's pinned README says Fire TV supports debloating only because Fire OS will not hand HOME to a third-party launcher. [CleanYourTV README][clean-home]
That is consistent with the absence of a working normal default-launcher setting.
It is too broad if interpreted as proof that no workaround can ever show a third-party launcher on HOME.
dumbtv implements two workarounds and publishes device-specific success reports. [Guard][guard], [Keeper][keeper], [AFTMM report][aftmm]
Neither project proves a reliable, supported replacement on all Fire TV versions, and neither establishes LG HOME control.
The AFTKM catalog preserves a failed older Guard attempt and says its later fix was not retested on that particular stick. [AFTKM report][aftkm]

## Permissions, rendering, focus, and performance

The launcher manifest has no `INTERNET`, advertising-ID, storage, or app-install permission.
It declares `RECEIVE_BOOT_COMPLETED` and caps usage access and task reordering at API 27. [Manifest][manifest]
The accessibility service requires system binding authorization and can draw an accessibility overlay.
It declares `canRetrieveWindowContent=false` and requests window-state events only. [Manifest][manifest], [service configuration][guard-config]
Thus "one permission" does not mean "no elevated configuration" or "no observation of the foreground application."
No network permission also does not remove the privileges of the separate ADB scripts or DNS app.
`Tile` is a focusable Android View with a custom `onDraw`, a visible border, and a 110 ms focus-scale animation. [Tile source][tile]
`Home.focusSearch` handles row boundaries, grid movement, section changes, and each section's remembered tile explicitly. [Home source][home-focus]
Back returns to the first tile; a new HOME intent resets focus when the activity is already resumed. [Home lifecycle][home-life]
These are concrete navigation policies worth comparing with Homescreen's launch-and-return expectations.
They are not evidence that browser focus or the Magic Remote behaves identically.
The launcher README claims a 107 KB APK, 60–70 MB foreground memory, and about 37 MB while another app plays.
It identifies a Fire TV Edition television with 1.4 GB RAM, but provides no reproducible benchmark protocol there. [Launcher documentation][launcher-doc]
The same document reports about 0.3 s of blank cover on HOME and under 0.25 s for the old Keeper path.
The AFTMM device report separately reports under 0.3 s with a real remote. [Launcher documentation][launcher-doc], [AFTMM report][aftmm]
The 250 ms polling interval alone is not an end-to-end latency measurement.
Source uses background work, stops banner animation on pause, and attempts reflective GPU-context trimming when hidden. [Home lifecycle][home-life]
Those choices explain optimization intent, not measured superiority over a web dashboard or either JavaScript framework.
The alarm tests use a pretend TV; they validate command selection and rollback logic, not real HOME latency. [Test source][alarm-tests]

## Backup and restoration are bounded

`preflight.sh` saves the first secure/global settings snapshots in the host's report directory. [Preflight][preflight]
It does not capture a full system image, all application data, or the original enabled state of every package.
`restore.sh` re-enables its package lists, resets app-ops/network policy, and restores selected settings from snapshots or bundled defaults. [Restore][restore]
It cannot automatically recover store applications the user uninstalled, their sessions, or lost data.
It disables personalDNSfilter and detaches HOME, but leaves downloaded applications installed. [Restore][restore]
The launcher-specific undo force-stops dumbtv, resets its hooks, and returns to Amazon HOME without uninstalling it. [Installer][install]
These are compensating operations, not a byte-for-byte rollback of the previous television state.

Launcher configuration uses `home.conf`; Fire OS 8 requires the writable media folder for ADB imports.
An explicit export creates `home-export.conf`, which can be copied back as `home.conf`. [Configuration source][config], [launcher documentation][launcher-doc]
The manifest disables Android backup, so a release/self-build signing-key mismatch can require uninstalling and losing private state. [Manifest][manifest], [installer][install]
The installer's blanket warning about impossible Fire OS 8 settings backup is narrower than current export support.
An explicit settings export is available, but it is not a full application backup. [Installer][install], [configuration source][config]
The DNS setup's separate `adb restore` trick clears that application's data and depends on an active backup service.
Some builds omit or disable that service, so the script has UI-automation and manual fallbacks. [App-data helper][appdata], [DNS script][dns]

## Update blocking and the separate DNS application

The cleanup's DNS list explicitly blocks OTA hosts such as `softwareupdates.amazon.com`. [Extra hosts][hosts]
Upstream advises restoration before an intentional firmware update, followed by reapplying cleanup. [FAQ][faq]
Security consequence, inferred from that policy: blocking firmware delivery also delays security fixes, not only advertisements or launcher changes.
Setup requires network ADB access, and the alarm helper changes system-wide alarm behavior. [Alarm helper][alarm], [launcher documentation][launcher-doc]
These are maintenance and trust costs, not requirements for Homescreen's no-root application.
personalDNSfilter is a separate Android application, not dumbtv's renderer or bundled launcher code.
The script pins F-Droid APK version code `1506103` and its SHA-256, but fetches its config template from `master` and HaGeZi data from `latest`. [DNS script][dns]
Therefore a pinned dumbtv checkout does not fully pin its downloaded configuration and blocklist inputs.
The launcher sends explicit broadcasts to personalDNSfilter's `BootUpReceiver` on return and through a repeating 15-minute alarm. [Filter source][filter]
This recovery design acknowledges that memory pressure can kill the VPN and leave filtering absent until restart. [Filter source][filter]
The separately pinned personalDNSfilter source confirms Android `VpnService` use and the receiver's `RECEIVE_BOOT_COMPLETED` sender requirement. [DNS manifest][dns-manifest]
That upstream revision is newer than dumbtv's pinned APK; source inspection does not prove binary equivalence.
Its receiver checks `AUTOSTART`; recovery is not unconditional when the filter configuration disables autostart. [DNS receiver][dns-receiver]
Android services, app-ops, UsageStats, ADB, and VPN integration are platform-specific, not webOS APIs.

## Licensing and relevance to the C3

- Root `LICENSE` explicitly includes `launcher/` under MIT; retain its copyright and permission notice when copying substantial code. [License][license]
- `catalog/devices/*.yaml` and `catalog/schema.json` are separately CC BY-SA 4.0, not MIT. [Catalog license][catalog-license]
- Root MIT excludes downloads; it lists personalDNSfilter as GPL-2.0, HaGeZi as GPL-3.0, and SmartTube as MIT. [License][license]
- personalDNSfilter source carries GPL-2.0-or-later notices; copied code needs that separate assessment. [DNS receiver][dns-receiver]
- Icon-pack artwork retains its author's license; downloaded blocklist data is not MIT launcher code. [Launcher documentation][launcher-doc], [license][license]

For this C3, the transferable findings are the sparse app/input layout, explicit focus rules, visible selection, and deliberate return behavior.
The native Java renderer and HOME workarounds are not a no-root webOS launcher foundation.
Whether an LG application can launch Moonlight-TV, open other applications, and regain useful focus needs the separate LG API investigation.
No conclusion here requires new filtering, debloating, blocked updates, or root access.

## Pinned sources

[revision]: https://github.com/humblemuzzu/dumbtv/commit/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc
[launcher-doc]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/README.md
[build]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/build.sh#L1-L87
[install]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/install.sh
[guard]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/src/tv/dumbtv/home/Guard.java
[keeper]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/src/tv/dumbtv/home/Keeper.java#L19-L177
[alarm]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/scripts/home.sh#L27-L79
[debloat]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/scripts/debloat.sh#L75-L112
[guard-config]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/res/xml/guard.xml
[clean-home]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/README.md#L119-L125
[aftmm]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/catalog/devices/fireos-amazon-aftmm.yaml
[aftkm]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/catalog/devices/fireos-amazon-aftkm.yaml#L29-L40
[manifest]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/AndroidManifest.xml
[tile]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/src/tv/dumbtv/home/Tile.java#L16-L145
[home-focus]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/src/tv/dumbtv/home/Home.java#L559-L619
[home-life]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/src/tv/dumbtv/home/Home.java#L310-L382
[alarm-tests]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/tests/test_futurity.py
[preflight]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/scripts/preflight.sh#L60-L73
[restore]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/scripts/restore.sh
[config]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/src/tv/dumbtv/home/Config.java#L203-L277
[appdata]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/scripts/appdata.sh#L1-L42
[dns]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/scripts/dnsfilter.sh
[hosts]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/data/blocklists/extra-hosts.txt#L14-L19
[faq]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/docs/FAQ.md#L68-L72
[filter]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/launcher/src/tv/dumbtv/home/Filter.java
[dns-manifest]: https://github.com/IngoZenz/personaldnsfilter/blob/94182b2b17b2f0f392e5d973d2076fb3b32abfde/app/src/main/AndroidManifest.xml
[dns-receiver]: https://github.com/IngoZenz/personaldnsfilter/blob/94182b2b17b2f0f392e5d973d2076fb3b32abfde/app/src/main/java/dnsfilter/android/BootUpReceiver.java
[license]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/LICENSE
[catalog-license]: https://github.com/humblemuzzu/dumbtv/blob/28828203b9f35796d0c8fb86f0ddf1b0a55f99cc/catalog/LICENSE
