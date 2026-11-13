# CleanYourTV upstream and its webOS ports

**CleanYourTV's Android launcher is a design reference, not an installable base for the LG C3.**
Its own instructions exclude webOS; four independently maintained webOS projects take different approaches to Home integration. [Platform boundary][boundary] [Port directory][ports]
The useful distinction is between recreating the screen, opening installed apps, intercepting Home, and disabling system services.
Those are separate projects, with different privileges and recovery risks.

## Scope and evidence

Reviewed on 2026-11-13, using source checkouts rather than README descriptions alone.
No TV commands, installation, builds, benchmarks, or physical-remote tests were performed.
"Verified" below means that the pinned source implements the behavior, not that it works on our TV.
Upstream acceptance notes remain reports by those projects, not independent verification.

| Repository | Reviewed commit |
| --- | --- |
| `Gathin23/cleanyourtv` | `b121838a666832fda3e7bddb702df9a6610d67aa` |
| `lasharor/cleanyourtv-WebOS` | `9df03df901fb5dafbc34e6e21b4cc37c8b30e809` |
| `SamuelSHernandez/cleanyourtv-webOS` | `4be30bddd3429258aac9f755581242f05cde43eb` |
| `OmkarK97/webos-vibehack` | `31a518aef23768067975f3ac2e464462a8046bab` |
| `Razdva122/clean-your-tv-lg-webos` | `e2c3884ba8a29aebc8efef7f8c09db5448cef90b` |

## Android architecture and permissions

- The reference launcher is a native Java Android application, not React, a WebView, or a portable web app.
  Its dependencies are AndroidX RecyclerView 1.3.2 and DynamicAnimation 1.0.0; JUnit is test-only.
  It targets/compiles SDK 34, requires SDK 26, and uses Java 17.
  Release builds enable R8/resource shrinking and use the local debug signing key. [Build configuration][android-build]
- `MainActivity` is exported, landscape, `singleTask`, absent from Recents, and declares `MAIN`/`HOME`/`DEFAULT` plus vendor Home categories.
  A separate Leanback filter makes it launchable from the stock app list.
  These Android manifest mechanisms explain its launcher status; a webOS web app does not inherit them. [Manifest][manifest]
- The manifest has no `INTERNET` permission.
  It requests network/Wi-Fi state, fine location for the SSID, `WRITE_SECURE_SETTINGS`, and a Yandex-specific TV-source permission.
  Intent/provider queries expose app discovery, settings, Home candidates, and vendor input providers without `QUERY_ALL_PACKAGES`. [Manifest][manifest]
- "No background services" is too broad for the current source.
  The manifest declares two accessibility services, a notification-listener revival service, a Dream screensaver, and a privileged theme provider.
  Accessibility helpers are opt-in during installation; secure-settings repair needs a separate opt-in grant.
  A normal installer run revokes and checks that grant instead of silently retaining it. [Manifest][manifest] [Installer switches][android-install-helpers]
- The accessibility descriptors request key filtering, not screen-content retrieval.
  The Home helper can add window-state events for stock-Home redirection.
  Treat permission declarations, installation grants, and enabled services as separate audit questions. [Home descriptor][home-descriptor] [Input descriptor][input-descriptor]

## Input, focus, and rendering decisions worth studying

- App tiles use RecyclerView entries with stable IDs.
  Discovery uses Android package activities and installed banners/icons; favorites occupy the first row, with optional module cards and a library.
  Returning focus follows an app key, then falls back to its prior slot if the app disappeared. [Adapter][adapter] [Focus restoration][android-lifecycle]
- D-pad navigation has explicit row boundaries, including RTL handling.
  Left/right stop at row ends; middle-of-row movement can use Android focus search.
  Up/down compute a destination, preserve the column where possible, and handle the library and top controls explicitly. [Navigation implementation][android-nav]
- Tile focus changes scale, translation, and the label; reduced-motion and animation-off paths avoid the full effect.
  A single separate `GlassView` moves between tiles with springs.
  Its "glass" is gradient fills, strokes, and glow rings cached in a hardware layer, not live backdrop blur. [Tile focus][android-tile-focus] [Glass drawing][glass]
- Leaving Home cancels held keys, idle timers, wallpaper playback, animations, stats, and popups.
  Memory-pressure handling releases tile artwork and caches only when Home is not visible, then marks tiles for rebuilding.
  These are concrete resource policies; the code does not establish C3 latency, RAM use, or frame rate. [Activity lifecycle][android-lifecycle]

The reusable ideas are focus identity, bounded navigation, cheap focus effects, reduced motion, and pausing invisible work.
Android's View, package, accessibility, and hardware-layer APIs themselves need platform-specific replacements.

## Android installation and recovery

The scripts implement a guarded handover, not merely "install an APK and disable the old launcher." [Installer][android-install]

1. Read the TV SDK before building; identify the current Home owner.
   Automatic stock recognition covers Android TV, Google TV, Leanback, and Xiaomi PatchWall; unknown owners require an explicit choice.
2. Build/push/install the APK; require installation success.
   Start the new activity and require `Status: ok` without an error before touching stock Home.
3. Grant location, compile the app, disable the selected stock launcher unless `none`, then set the new Home activity.
4. Resolve Home again.
   If it is not the new launcher, enable the stock launcher and restore its Home activity.
   If recovery cannot be confirmed, write local rescue commands and report that ADB access is still needed.

The order and rollback are verified source behavior, not a guarantee against lost connectivity or firmware-specific failure. [Handover and rollback][android-install]

- `disable.sh` validates package names, refuses protected Android/TV middleware packages, and guards the current Home owner.
  It excludes setup wizards, fallback activities, and factory-test apps from usable replacement launchers.
  It also preserves setupwraith when it owns saved Wi-Fi networks, or ownership cannot be read. [Disable guards][disable]
- The script saves a recovery record before applying `pm disable-user --user 0`, then reads package states back.
  A shell batch returning successfully does not prove that firmware accepted each package change. [Save/apply/read-back][disable-apply]
- Restore replays recorded package enablement, the prior Home component, and animation scales.
  Records are keyed by TV address and list; missing records trigger a broader fallback that enables the list and resets scales.
  That fallback can turn on packages disabled before cleanup.
  Restore leaves the new launcher installed and does not know about changes outside its record/list. [Restore contract][restore-doc] [Restore read-back][restore]
- Restore read-back can flag a wrong Home or packages still disabled, but unavailable reads only print warnings.
  Do not equate a zero exit code with complete physical recovery. [Restore implementation][restore]
- Upstream warns about CVTE stock-Home dependencies, factory modes, injected-key false confidence, and closing debugging after changes.
  These are Android safety lessons, not instructions to apply Android package lists to LG. [Safety rules][boundary]

## What the linked webOS projects actually do

`SHOWCASE.md` explicitly says its linked projects are neither reviewed nor maintained by CleanYourTV.
Its listings are discovery pointers, not compatibility certification. [Directory disclaimer][directory-disclaimer]

### SamuelSHernandez: separate app, conservative Home integration

- This is a webOS HTML/CSS/JavaScript rewrite under `webos/`, with a Python installer/journal rather than Android launcher code.
  The adapter calls fixed Luna URIs for app listing and launch, permits only known launch IDs, and falls back to a host-synced inventory.
  Inputs can also come from that baked inventory. [Adapter][samuel-adapter] [Install lifecycle][samuel-lifecycle]
- The install workflow distinguishes installed, launched, running, foreground, and human-confirmed ready.
  Restore removes owned apps; Home handling is a separate integration. [Lifecycle source][samuel-lifecycle]
- Its default documented setup keeps LG Home intact and suggests Quick Access.
  The optional external Home watcher has persistent stop, redirect/start limits, and a three-second second-Home escape.
  The watcher source explicitly lists hardware assumptions that remain unproven. [Setup][samuel-setup] [Watcher][samuel-watcher]
- Its remote code handles arrows, Back 461, a 600 ms held OK, and keyup activation.
  A 400 ms click guard prevents duplicate Magic Remote key/click activation; focus movement is a pure section/row calculation.
  This is directly relevant input logic, but still needs physical C3 validation. [Keys][samuel-keys] [Navigation][samuel-nav]

### OmkarK97: separate app plus an external Home watcher

- `appinfo.json` declares a 1920×1080 web app.
  Its JavaScript uses Luna launch calls, key handlers, mouseover, and clicks. [Package][omkar-package] [UI source][omkar-ui]
- `home-watch.py` runs on another device, subscribes to foreground-app information over SSAP, and launches the custom app when LG Home appears.
  A second LG-Home event within three seconds skips redirection; reconnect logic handles lost connections.
  This is an after-the-fact redirect, not replacing webOS's Home handler.
  The comment's "about half a second" visibility claim was not measured here. [Watcher source][omkar-watch]

### lasharor: rooted Home takeover and optional service suppression

- The installer explicitly requires UID 0, Homebrew boot hooks, `luna-send`, and a supported systemd/Node environment.
  It installs a manager first; the manager performs the later setup. [Installer gates][root-install]
- Boot hooks select either a bind mount over LG's Home directory or a stand-in over its native Home executable.
  This preserves the stock Home identity while replacing what runs; it is not ordinary Developer Mode app behavior. [Home hook][root-home]
- The optional cleanup stops services, bind-mounts no-op stubs over selected binaries, and blocks selected domains through hosts entries.
  Important caveat: writable `/etc/hosts` is edited directly; only the read-only fallback uses a temporary bind mount.
  "Everything is RAM-only and reboot undoes it" would therefore overstate the current implementation. [Cleanup source][root-debloat]
- Uninstall removes boot hooks, invokes undo scripts, restores input bindings, removes packages, and normally reboots.
  Those are recovery mechanisms, not proof of compatibility with our C3 firmware. [Uninstaller][root-uninstall]

### Razdva122: C3-specific evidence, substantially larger Home integration

- This fork descends from OmkarK97 and adds separate no-root and root editions.
  The no-root route includes a native, windowless Home Helper, not just a browser app. [Helper manifest][c3-helper] [Provenance][c3-notices]
- The C relay opens named Magic Remote evdev devices, checks compatibility, grabs one input source, and forwards allowed events to another.
  It filters Home, has emergency-release handling, and releases input if its controller heartbeat stalls beyond two seconds.
  A Node controller uses webOS services to launch the selected Home.
  "No root" here does not mean "only public web-app JavaScript." [Relay][c3-relay] [Controller][c3-controller]
- The compatibility notes include C3 reports and scoped physical acceptance for OLED55C3RLA firmware 43.21.71.
  They separate editions, exact artifacts, and untested cases; they do not establish our C3's compatibility.
  Current emergency escape uses three short Home presses; source includes persistent stop and input-release behavior. [Compatibility and limits][c3-compat] [Relay][c3-relay]
- Documented limits include Developer Mode expiry, SSAP pairing/network dependency, non-instant startup, and separate standby/cold-boot testing.
  Hiding tiles does not remove system ads; wheel-to-tile navigation is not implemented.
  Its Home integration needs a separate risk decision; it is not required to recreate the launcher UI. [Limits][c3-compat]

## Licensing and reuse boundaries

The Android project and all four checked ports use MIT licenses for their project code, with notice-preservation requirements. [Android][license] [Samuel][samuel-license] [Omkar][omkar-license] [lasharor][root-license] [Razdva][c3-license]
Bundled Outfit is SIL OFL 1.1; Android's Fluent Emoji assets carry their own MIT attribution. [Font exception][license] [Emoji notices][emoji-license]
Do not treat every fork asset as MIT: Razdva's notices identify separately licensed fonts, dependencies, LG screenshots, and permission-limited wallpaper video. [Third-party notices][c3-notices]

For this no-root C3 dashboard, borrow interaction rules and app-launch adapter boundaries first.
Developer Mode and Moonlight-TV are already installed; existing AdGuard filtering makes upstream debloat work outside our scope.
Evaluate launching installed apps and returning to the dashboard within issue #1's normal-app scope.
Home interception needs a separate scope decision, even when a helper does not require root.
Keep the binding issue #1 scope; this note does not propose root, new filtering, or system-service changes.
The [no-root C3 synthesis](no-root-lg-c3.md) owns the Homescreen recommendation, including TMDB and Home Assistant boundaries.
Nothing here establishes a React-versus-Preact performance result on the C3.

[boundary]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/AGENTS.md#L15-L64
[ports]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/SHOWCASE.md#L275-L296
[directory-disclaimer]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/SHOWCASE.md#L3-L22
[android-build]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/build.gradle#L5-L50
[manifest]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/AndroidManifest.xml
[android-install]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/build-and-install.sh#L12-L214
[android-install-helpers]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/build-and-install.sh#L216-L267
[home-descriptor]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/res/xml/home_key_service.xml
[input-descriptor]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/res/xml/input_key_service.xml
[adapter]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/java/com/gathin/tvhome/AppAdapter.java#L225-L310
[android-nav]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/java/com/gathin/tvhome/MainActivity.java#L2442-L2489
[android-tile-focus]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/java/com/gathin/tvhome/AppAdapter.java#L945-L1001
[glass]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/java/com/gathin/tvhome/GlassView.java
[android-lifecycle]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/app/src/main/java/com/gathin/tvhome/MainActivity.java#L1276-L1366
[disable]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/tools/disable.sh#L32-L260
[disable-apply]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/tools/disable.sh#L378-L440
[restore-doc]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/docs/restore.md#L22-L73
[restore]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/tools/restore.sh#L78-L123
[samuel-adapter]: https://github.com/SamuelSHernandez/cleanyourtv-webOS/blob/4be30bddd3429258aac9f755581242f05cde43eb/webos/launcher/js/adapter-webos.js
[samuel-lifecycle]: https://github.com/SamuelSHernandez/cleanyourtv-webOS/blob/4be30bddd3429258aac9f755581242f05cde43eb/webos/cytv_webos/lifecycle.py#L1-L30
[samuel-setup]: https://github.com/SamuelSHernandez/cleanyourtv-webOS/blob/4be30bddd3429258aac9f755581242f05cde43eb/webos/docs/setup.md#L104-L119
[samuel-watcher]: https://github.com/SamuelSHernandez/cleanyourtv-webOS/blob/4be30bddd3429258aac9f755581242f05cde43eb/webos/cytv_webos/watcher.py#L1-L100
[samuel-keys]: https://github.com/SamuelSHernandez/cleanyourtv-webOS/blob/4be30bddd3429258aac9f755581242f05cde43eb/webos/launcher/js/keys.js
[samuel-nav]: https://github.com/SamuelSHernandez/cleanyourtv-webOS/blob/4be30bddd3429258aac9f755581242f05cde43eb/webos/launcher/js/nav.js
[omkar-package]: https://github.com/OmkarK97/webos-vibehack/blob/31a518aef23768067975f3ac2e464462a8046bab/app/appinfo.json
[omkar-ui]: https://github.com/OmkarK97/webos-vibehack/blob/31a518aef23768067975f3ac2e464462a8046bab/app/app.js
[omkar-watch]: https://github.com/OmkarK97/webos-vibehack/blob/31a518aef23768067975f3ac2e464462a8046bab/home-watch.py
[root-install]: https://github.com/lasharor/cleanyourtv-WebOS/blob/9df03df901fb5dafbc34e6e21b4cc37c8b30e809/install.sh#L1-L37
[root-home]: https://github.com/lasharor/cleanyourtv-WebOS/blob/9df03df901fb5dafbc34e6e21b4cc37c8b30e809/scripts/10-cleanyourtv-home
[root-debloat]: https://github.com/lasharor/cleanyourtv-WebOS/blob/9df03df901fb5dafbc34e6e21b4cc37c8b30e809/scripts/debloat-stop.sh
[root-uninstall]: https://github.com/lasharor/cleanyourtv-WebOS/blob/9df03df901fb5dafbc34e6e21b4cc37c8b30e809/uninstall.sh
[c3-helper]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/appinfo.json
[c3-relay]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/relay.c#L88-L157
[c3-controller]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js
[c3-compat]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/docs/COMPATIBILITY.md#L51-L134
[license]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/LICENSE
[emoji-license]: https://github.com/Gathin23/cleanyourtv/blob/b121838a666832fda3e7bddb702df9a6610d67aa/launcher/ICONS-LICENSE-FLUENT-EMOJI.txt
[samuel-license]: https://github.com/SamuelSHernandez/cleanyourtv-webOS/blob/4be30bddd3429258aac9f755581242f05cde43eb/webos/LICENSE
[omkar-license]: https://github.com/OmkarK97/webos-vibehack/blob/31a518aef23768067975f3ac2e464462a8046bab/LICENSE
[root-license]: https://github.com/lasharor/cleanyourtv-WebOS/blob/9df03df901fb5dafbc34e6e21b4cc37c8b30e809/LICENSE
[c3-license]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/LICENSE
[c3-notices]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/THIRD_PARTY_NOTICES.md
