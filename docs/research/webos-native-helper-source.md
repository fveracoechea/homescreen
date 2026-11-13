# No-root webOS Home Helper source audit

**The helper intercepts an LG input device; it does not register a public replacement-Home API.**
It requires a native app, readable/writable evdev devices, local Luna launch access, and a paired SSAP connection for foreground/power monitoring.

## Scope and evidence

Reviewed on 2026-11-13 at `Razdva122/clean-your-tv-lg-webos` commit `e2c3884ba8a29aebc8efef7f8c09db5448cef90b`.
No upstream scripts, tests, builds, installers, or TV commands ran; no private configuration or credentials were read.
This note audits the native runtime and reuse boundary, not installation admission, startup persistence, or physical C3 acceptance.
Source mechanisms below are not measurements or guarantees for the owner's firmware or remote.

## Package and process boundary

- `com.local.nativehome` version `0.8.4` is a native, windowless app whose executable entry is `detach`.
  Its declared ACGs are `application.launcher`, `activity.operation`, and `activity.query`; there is no input-device ACG declaration. [Helper manifest][helper-manifest]
- `detach` forks, creates a session, sets `NODE_PATH`, and executes the TV's `/usr/bin/node`.
  An ordinary tile launch runs `helper-entry.js`, which opens `com.gathin.tvhome` with `showHelper:true` through `luna-send-pub`.
  Only explicit start, automatic-start, or valid setup-generation parameters select the controller path.
  Thus opening the helper tile does not itself clear an emergency stop. [Entry][entry] [Detach][detach]
- The controller path acquires `controller.lock`, detaches, opens `state/bootstrap.log`, and executes `native.js`.
  That Node process creates a `webos-service` identity named `com.local.nativehome`, maintains activity ownership, and spawns the C `relay` over pipes.
  A separate packaged JS service, `com.local.nativehome.service`, supplies startup/status/inventory methods; it is not the input relay. [Detach][detach] [Controller initialization][controller-start] [Service][startup-service]
- The builder compiles only `detach.c`, `relay.c` plus `filter.c`, and `resume.c` into native executables.
  It also copies `native/service/app-inventory.js` into the app and shares storage/diagnostic JS with the service.
  Other C files under `native/app/`, such as `private-lease.c` and `stop-fs.c`, are not evidence of protection in this installed path. [Build staging][build]
- The separate dashboard is `com.gathin.tvhome`, a web app with a nontransparent CARD window and `1920x1080` resolution.
  It retains its own package identity. [Dashboard manifest][home-manifest]

Native-app type and separate LS2 identities establish process separation, not an official boot privilege or service-lifecycle exemption.
The source does not resolve [LG's October 2025 statement](https://forum.webostv.developer.lge.com/t/start-service-on-boot/27945/2) that services start from foreground apps and apps launch by user.
A startup-only JS service without the relay remains an unverified design possibility, not a guaranteed supported solution.

## What access makes no-root possible

The inspected input path neither elevates its UID nor invokes `sudo`, `setuid`, device `chmod`, mounts, or a root daemon.
It attempts ordinary device opens, ioctls, and writes in the native app's existing execution context. [Detach][detach] [Relay][relay]
No-root therefore means that compatible firmware already permits those operations, not that evdev access is universally available to Developer Mode apps.
The source does not establish the owner's actual device permissions, jail mounts, or security policy.

| Required access | Operation and purpose |
| --- | --- |
| Visible `/dev/input/event0` through `event31` | Scan by exact kernel device name, rather than fixed event number. |
| Read access to `LGE M-RCU - Builtin [0]` | Read the physical Magic Remote event stream and query capabilities/key state. |
| Exclusive-grab ioctl on that source | `EVIOCGRAB` prevents the ordinary consumer path from receiving that source while the relay owns it. |
| Read/write access to `LGE M-RCU - Builtin [1]` | Inject allowed events into an existing LG device; query/release its held keys. No `/dev/uinput` device is created. |
| Optional read access to `LGE RCU` | Observe standard IR Home without grabbing or replaying that remote. |
| Local LS2/Luna launch permission | Open the selected dashboard or LG Home independently of the input event stream. |
| Writable shared state and group access | Exchange commands across the helper/controller and service namespaces; retain stop state and the SSAP key. |
| Paired SSAP at the TV's own LAN address | Observe foreground/power and retrieve inventory; separate from LS2 permission. |

These operations are explicit in the [relay][relay], [controller][controller], [monitor][monitor], and [storage implementation][storage].
The helper compares source/destination event-type, key, relative-axis, and absolute-axis capability bitmaps, plus ABS X/Y metadata, before grabbing.
It drains pre-grab events and waits up to five seconds for both devices' held-key sets to clear.
It refuses incompatible, missing, busy, or ungrabbable devices instead of synthesizing a replacement device. [Compatibility checks][relay-setup] [Wait policy][startup-wait]
Its event structure has a fixed 16-byte layout, and the builder targets static ARM32 `arm-linux-musleabi`; this is not portable evdev middleware. [Event layout][filter-header] [Build][build]

## Input semantics and remote coverage

| Event/source | Source behavior, not hardware acceptance |
| --- | --- |
| Magic Remote Home, Linux code `773` | First key-down emits `HOME`; Home down/up/repeat events do not reach the destination while routing is enabled. A held Home is not a separate stock-Home action. |
| Triple Home emergency | Three complete 40–500 ms taps, with the oldest down-time within two seconds of the final release, produce release reason `27`. Repeats, another pressed key, or invalid timing reset the sequence. |
| Cursor-show, code `1198` | Passes unchanged and does not interrupt the triple-Home sequence. |
| Back, Linux code `412` | Passes unchanged. Down/up also notify the controller; a 1.2-second hold requests a one-time LG Home visit without stopping the helper. |
| Other keys, pointer axes, wheel records, synchronization | Pass unchanged through the destination device, except `SYN_DROPPED`, which stops the grabbed relay rather than guessing missing events. |
| Home routing disabled | `D` makes Home pass through, but the relay remains grabbed and forwards events. This is not Stop or input release; disabled Home also bypasses triple-Home recognition. |
| Optional standard IR | All IR events still reach webOS directly. A Home release below one second emits `IRHOME`; the controller delays its dashboard launch by 700 ms. Repeated taps reset that delay. |
| IR long Home / lost IR source | A hold of at least one second stays with webOS. Losing IR observation disables only that observer until relay restart. IR overflow discards events through the next synchronization record. |

The [filter][filter] and [relay loop][relay-loop] implement these rules; [controller dispatch][controller-dispatch] implements the IR delay and launch guards.
The 700 ms IR delay is a fixed heuristic, explicitly not a model-specific measurement.
IR Home is an after-the-fact foreground launch, so it can expose LG Home first; Magic Remote Home is consumed before ordinary delivery.
The IR filter also detects triple Home, but the helper does not implement its Magic Remote long-Back timer on the IR observer. [Relay loop][relay-loop]
The first Home press can launch the dashboard before a later third tap completes the emergency sequence.
Pass-through code does not prove pointer calibration, wheel UX, key-up behavior, voice controls, CEC, phone remotes, gamepads, or every Bluetooth remote.
Other event sources are not globally intercepted; wheel events are forwarded, not translated into dashboard tile navigation. [Relay][relay] [Filter][filter]

## Luna and SSAP are different control paths

The controller uses `luna://com.webos.applicationManager/launch` for the hardcoded custom app ID and `com.webos.app.home`.
Each request has a three-second deadline; an accepted reply means accepted launch, not confirmed foreground visibility.
Its presentation cleanup also attempts `closeByAppId` for the custom app, but terminal recovery deliberately does not require cross-app close permission. [Launch/presentation][controller-launch] [Terminal handling][controller-finish]

`screen-watch.js` connects to `wss://<own noninternal IPv4>:3001`, not a configured external server or loopback.
It registers with the saved key and subscribes to `getForegroundAppInfo` and `tvpower/power/getPowerState`.
It retries network failures with 10–60-second backoff; a missing key, rejected pairing, or selected authorization errors can stop monitoring until restart.
TLS certificate verification is disabled with `rejectUnauthorized:false`.
The endpoint restriction reduces exposure, but this is not certificate-pinned peer authentication. [Monitor][monitor]

The SSAP manifest requests `READ_APP_STATUS`, `READ_RUNNING_APPS`, `READ_POWER_STATE`, `CONTROL_POWER`, `READ_INSTALLED_APPS`, and `READ_INPUT_DEVICE_LIST`.
Both monitor and inventory use that full set; upstream says smaller registrations can replace the permission set associated with the same key.
The inspected monitor reads power state; requesting `CONTROL_POWER` is not evidence that it issues power-off commands. [Monitor registration][monitor-register] [Inventory][inventory]
Inventory uses SSAP `listLaunchPoints`, optional `listApps`, and `tv/getExternalInputList`.
Optional icon downloads accept only the selected TV host and bounded HTTP(S) responses, without redirects or supplied credentials. [Inventory][inventory]

Its screen policy redirects a watched app's transition to LG Home, allowing a blank foreground gap of at most 2.5 seconds.
Back held for 700 ms to ten seconds marks an intentional stock-Home transition and suppresses that redirect.
The watched list comes from `apps.json`, or an authenticated inventory fallback if that configuration is unavailable. [Screen policy][screen-policy] [Inventory fallback][controller-watch]
Wake/return guards can request the dashboard again, with up to two retries inside 30 seconds when LG Home remains foreground.
A one-time LG Home visit suppresses return routing for seven seconds; it does not persistently disable routing. [Controller routing][controller-routing] [LG visit][controller-visit]
SSAP loss does not directly disable Magic Remote interception or the controller-to-relay heartbeat.
Consequently, local Home launch can remain usable while exit/wake monitoring is unavailable; missing power evidence can also prevent the special device-removal recovery described below. [Monitor][monitor] [Runtime][controller]

## Credentials, storage, and trust

- The on-TV pairing credential is `com.local.nativehome/state/ssap-key.json`, intended mode `0640`; it is not an LG account password.
  The monitor reuses it and terminates a pairing-required flow instead of accepting a new unattended pairing.
  The host pairing code initially requests a broader remote-control permission list, so audit initial authorization separately from the helper's six runtime permissions. [Key reads][monitor-register] [Host pairing][pairing] [Initial permissions][initial-permissions]
- The package postprocessor provisions helper app/service state as `prisoner:jailer`, UID/GID `5999:5000`, mode `0770`.
  Home's service channel uses `2770`; ordinary request/response files use `0660`.
  These are shared-group trust boundaries, not secrets isolated from every process in that group and visible namespace. [Package modes][package-modes] [Storage][storage]
- Runtime state includes `home-control.json`, `apps.json`, control/request/response records, controller PID/logs, `blocked`, `watchdog`, and `stop-generation`.
  Canonical storage functions check inode identity, symlinks, regular-file/link counts, size bounds, owner/group, and modes; writes use staging, rename, and fsync.
  Retained permission drift has explicit repair/refusal paths; it is not permission to make arbitrary files world-writable. [Storage][storage]
- Logs include foreground app IDs, launch replies, timing, and errors; treat them as private usage evidence.
  `controller.log` and its previous file each have a 128 KiB bound, but `detach` appends `bootstrap.log` separately without that rotation. [Logger][logger] [Detach][detach]
- New Home controls go through `com.gathin.tvhome.renewal` and its own jail-visible `state/home-control` channel.
  The service verifies the actual LS2 application identity `com.gathin.tvhome`; payload identity fields cannot authorize another dashboard.
  It serializes requests with random IDs and five-second expiry; the controller polls every 400 ms, correlates replies, and retains a legacy helper-state channel. [Broker authorization][broker] [Channel protocol][channel] [Controller channels][controller-channel]
- No general shell/RPC command executor or network listener appears in the audited controller.
  However, hardening is uneven: lock creation, bootstrap logging, and several legacy control/latch reads or writes use direct filesystem calls.
  Do not describe the complete runtime as symlink-proof or isolated from hostile co-installed native code. [Locks][locks] [Detach][detach] [Relay latches][relay] [Controller][controller]

## Stop, watchdogs, release, and limits

1. The controller writes a heartbeat byte every 400 ms; the relay acknowledges over stdout.
   The relay releases after more than two seconds without controller input; the controller kills an unresponsive relay after more than 2.5 seconds.
   Relay stdout is nonblocking, so a full/broken controller pipe triggers cleanup instead of blocking reports indefinitely. [Relay][relay] [Controller timer][controller-timer] [Timeout policy][runtime-policy]
2. Normal relay cleanup queries the destination's held keys and injects key-up plus synchronization records before ungrabbing the source and closing devices.
   It attempts every cleanup step even after an earlier failure; incomplete cleanup becomes reason `31`, not a retryable timeout.
   An exclusive `relay cleanup` mode can release destination keys after the old worker exits. [Cleanup][relay-cleanup]
3. Triple Home, explicit Stop, and most terminal failures retain stop state; a timeout uses a distinct `watchdog` latch.
   Clean source-disappearance exit `25` does not itself retain a stop latch.
   Where a checked generation is available, controller/relay bind to it and reject stale setup or Stop races before later emissions/launches.
   The controller has legacy cases without a generation, so do not claim that every invocation has this additional fence. [Controller initialization][controller-start] [Generation checks][generation] [Stop storage][storage]
4. Only a surviving controller can retry recognized timeout `20` or its own watchdog SIGKILL.
   It waits for process/stdio closure, runs cleanup with a 2.5-second deadline, then waits 1.5 seconds.
   At most five retries occur within a rolling ten-minute window; READY clears only the owned watchdog latch, never `blocked`.
   Stop, cleanup failure, emergency, unrelated crashes, or exhausted retries terminate recovery. [Classification][runtime-policy] [Worker recovery][controller-recovery]
5. Device disappearance has a narrow suspend exception.
   Within a recent 15-second power-off hint, both device operations must report `ENODEV`/`ENXIO` in the expected cleanup pattern to produce reason `32`.
   The controller then waits for fresh settled Active and 1.5 seconds before reopening input; missing/stale power evidence does not qualify. [Relay cleanup][relay-cleanup] [Power policy][power-policy] [Controller wake][controller-watch]
6. On explicit Stop/emergency, terminal UI handling waits for outstanding custom launches and successful cleanup before requesting LG Home.
   Unknown launch outcomes, failed cleanup, or a rejected LG launch are logged failures, not confirmed visual recovery.
   Other terminal errors do not all request LG Home. [Terminal handling][controller-finish] [Classification][runtime-policy]

Routing Off, one-time Open LG Home, persistent Stop, and uninstall are different operations.
Explicit confirmed Start sends `nativeHomeStart:true`; the controller can clear both latches, unlike merely opening the tile or dashboard. [Start UI][start-ui] [Entry][entry] [Initialization][controller-start]
The watchdog is software in two processes, not an independent hardware recovery channel.
If both processes stall, cleanup cannot run; abrupt termination cannot guarantee injected key releases or persistent-latch writes.
The relay's emergency gesture also cannot execute while that process is frozen.
The included tests exercise timing, overflow, pipe backpressure, cleanup failures, and stale workers using synthetic evdev/Luna/time boundaries.
They are useful source evidence, not physical remote or C3 certification; none ran during this research. [Filter tests][filter-tests] [Relay tests][relay-tests] [Controller tests][controller-tests]

## Smallest plausible reuse boundary

The existing helper is not configurable with an arbitrary target app ID through its runtime settings.
`apps.json` supplies watched content-app IDs, and `home-control.json` supplies an enabled boolean; neither selects the dashboard.
Custom Home IDs, helper paths/identities, channel paths, exclusions, and broker caller checks are hardcoded in several files. [Controller][controller] [Entry][entry] [Screen policy][screen-policy] [Broker][broker]

For a separately authorized experiment, the smallest useful fork is the relay/filter plus a small local-launch controller, retaining heartbeat, cleanup, exclusive locks, persistent Stop, and explicit resume.
A bare relay without its controller would time out; a blind Home redirect loop would lose the existing release/recovery safeguards.
Making the target ID explicit would require coordinated source/package changes, including informational entry behavior and any retained settings broker.
App-exit redirects, SSAP inventory/power monitoring, renewal, themes, updater machinery, and upstream dashboard assets are separable from physical Home interception.
Removing those components would create a new, unvalidated helper, not a supported upstream configuration.
In particular, removing SSAP also removes the current exit/wake logic and its power-removal exception.
This is a reuse assessment, not a Homescreen architecture change or installation recommendation.

Project code uses MIT; retain its copyright and permission notices in copies or substantial portions.
Bundled modern `ws` is MIT; legacy `ws`, async-limiter, safe-buffer, core-js, and generated helpers carry additional retained MIT notices.
TV-provided `webos-service` is not redistributed by upstream.
No UI/font/video assets are necessary for this narrow reuse; do not assume those assets share the helper's license. [License][license] [Third-party notices][notices] [WebSocket selection][websocket]

[helper-manifest]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/appinfo.json
[home-manifest]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/launcher/appinfo.json
[entry]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/helper-entry.js#L1-L44
[detach]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/detach.c#L7-L13
[build]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/scripts/build.sh#L28-L48
[startup-service]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/service/service.js
[relay]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/relay.c
[relay-setup]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/relay.c#L45-L107
[relay-loop]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/relay.c#L108-L136
[relay-cleanup]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/relay.c#L138-L157
[startup-wait]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/startup.h
[filter]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/filter.c#L2-L36
[filter-header]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/filter.h
[controller]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js
[controller-start]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L9-L135
[controller-launch]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L178-L419
[controller-visit]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L387-L463
[controller-channel]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L469-L694
[controller-finish]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L773-L869
[controller-recovery]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L871-L1017
[controller-dispatch]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L990-L1059
[controller-timer]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L1061-L1156
[controller-routing]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L1092-L1139
[controller-watch]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/native.js#L1220-L1378
[monitor]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/screen-watch.js
[monitor-register]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/screen-watch.js#L77-L152
[inventory]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/service/app-inventory.js
[screen-policy]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/screen-policy.js
[power-policy]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/power-policy.js
[pairing]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/cytv/tv.py#L243-L297
[initial-permissions]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/lgtv.py#L16-L26
[package-modes]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/scripts/fix-package-data.py#L17-L33
[storage]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/state-permissions.js
[logger]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/state-permissions.js#L1377-L1410
[broker]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/renewal-service/service.js#L193-L237
[channel]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/renewal-service/home-control.js
[locks]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/lock.h
[generation]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/stop-generation.h
[runtime-policy]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/runtime-policy.js#L2-L49
[start-ui]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/launcher/helper-control.js#L289-L323
[filter-tests]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/test_filter.c
[relay-tests]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/prototype/test_relay_watchdog.c
[controller-tests]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/tests/controller-watchdog.cjs
[license]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/LICENSE
[notices]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/THIRD_PARTY_NOTICES.md#L1-L24
[websocket]: https://github.com/Razdva122/clean-your-tv-lg-webos/blob/e2c3884ba8a29aebc8efef7f8c09db5448cef90b/native/app/websocket.js
