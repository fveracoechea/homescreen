# LG C3 passive pre-cleanup baseline

This is a read-only snapshot for [#118][spec], captured on 2026-12-26 at 23:05:10 UTC on the OLED77C3PUA.
It records the TV as found, with LG Home still the Default Home and firmware update protections already configured.
The foreground app, input and viewing workload were not controlled or recorded.
Use this as a pre-cleanup reference for [#120][snapshots]; follow the [controlled measurement procedure](lg-c3-performance-procedure.md) before comparing resource use.

| Device or resource     | Observation                                     |
| ---------------------- | ----------------------------------------------- |
| Firmware / webOS SDK   | `43.22.04` / `11.2.0`                           |
| OTA build ID / kernel  | `HE_DTV_W23O_AFABATAA` / `6.12.44-352`          |
| Uptime / load averages | 2,675.84 seconds / 14.23, 13.89, 13.23          |
| RAM                    | 1,971.4 MiB total, 322.0 MiB available          |
| Swap                   | 600.0 MiB total, 279.5 MiB used, 320.4 MiB free |
| `/var` / `/media`      | 508.2 MiB / 3.86 GiB available                  |

## Processes and preload

`ps` listed 346 OS processes, including the SSH and sampling processes.
The [full process snapshot](lg-c3-passive-baseline-processes.txt) includes kernel threads, RSS and virtual memory in KiB, with command arguments excluded.
The five largest RSS values were Netflix (216.9 MiB), YouTube's `cobalt` (125.5 MiB), `WebAppMgr` (107.9 MiB), LG Home's `fapp.home` (93.7 MiB) and Prime Video's `ignition` (92.7 MiB).
RSS can count shared pages in multiple processes.

The Home Chooser service had one matching process.
The Homebrew Channel's bundled Dropbear had three matching processes, including the sampling session.
One `WebAppMgr` process had the Homescreen app ID.
Four processes had an explicit `reason: "preload"` argument: YouTube, Prime Video, Browser and Live TV.
These launch arguments describe process origin; they do not establish current application-manager or foreground state.
No app-manager running list was collected.

The preload manager reported 21 policies, all enabled, with 14 also marked allowed.
Browser was enabled and allowed for partial, one-shot preload and had `allowedApps=true` in the persisted preference file.
Google Assistant and Tips had no exact app-ID entry in the runtime policies or persisted `allowedApps`.
Their preload support remains unknown.

<details>
<summary>Runtime preload policy fields</summary>

| App ID                           | Allowed | Enabled | Schedule | Mode      |
| -------------------------------- | ------- | ------- | -------- | --------- |
| `com.webos.app.lgchannels`       | true    | true    | periodic | partial   |
| `com.webos.app.home`             | true    | true    | periodic | criu      |
| `amazon`                         | true    | true    | oneshot  | partial   |
| `netflix`                        | true    | true    | periodic | partial   |
| `com.webos.app.browser`          | true    | true    | oneshot  | partial   |
| `com.webos.app.livetv`           | true    | true    | periodic | partial   |
| `com.webos.app.hdmi1`            | true    | true    | periodic | partial   |
| `com.webos.app.hdmi2`            | true    | true    | periodic | partial   |
| `pooq`                           | false   | true    | oneshot  | partial   |
| `vudu`                           | false   | true    | oneshot  | partial   |
| `airplay`                        | true    | true    | periodic | partial   |
| `com.webos.app.hdmi4`            | true    | true    | periodic | partial   |
| `com.webos.app.livemenu`         | true    | true    | periodic | partial   |
| `com.webos.app.miracast`         | true    | true    | periodic | partial   |
| `com.webos.app.miracast-overlay` | false   | true    | periodic | partial   |
| `globoplaywebos`                 | false   | true    | periodic | partial   |
| `yandex.alice`                   | false   | true    | periodic | partial   |
| `com.webos.app.usbc1`            | false   | true    | periodic | partial   |
| `com.webos.app.usbc2`            | false   | true    | periodic | partial   |
| `com.webos.app.hdmi3`            | true    | true    | periodic | partial   |
| `youtube.leanback.v4`            | true    | true    | periodic | semi-full |

</details>

## Settings and prerequisites

Root SSH returned UID `0` with public-key authentication on port 22.
Homebrew Channel `0.8.0` was installed with its persistent startup script present.
Home Chooser `0.3.1` answered `getInfo` with API level `3` and `root: true`.
The SSH-side call reported `permitted: false` and `isSelectedHome: false` for its caller.
This does not test permission from a Homescreen build that declares the Home Chooser permission.
The installed Homescreen `0.2.2` has no Home category.

`softwareUpdateEnable` was `false`.
The Homebrew `webosbrew_block_updates` flag was present, but no Homebrew update-host entries were present in `/etc/hosts`.
The separate [AdGuard rules][dns] cover `snu.lge.com`, `su-dev.lge.com`, `su.lge.com` and `su-ssl.lge.com` for this TV.
The AdGuard query log showed blocked TV queries for `snu.lge.com` at 22:21:02 UTC.
No test DNS query or update check was sent from the TV.

These objects are the `settings` fields from four successful `getSystemSettings` replies:

```json
{
  "general": {
    "adCookie": "on",
    "welcomeFeature": "on",
    "sportsAlarm": "on",
    "homePromotion": "off"
  },
  "option": {
    "livePromotion": "on",
    "livePlus": "off",
    "promotionStreamer": "off",
    "webOSPromotionVideo": "on"
  },
  "other": {
    "contentRecommendation": "off"
  },
  "support": {
    "softwareUpdateEnable": false
  }
}
```

## Repeating the snapshot

Run the same reads over the authorized SSH connection.
Use `luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service URI PAYLOAD < /dev/null` for the settings, firmware and preload queries.
Use `-a org.webosbrew.homechooser` in place of `-m` for Home Chooser `getInfo`.

| Observation                | Read                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Uptime, memory and storage | `uptime`, `/proc/uptime`, `/proc/meminfo`, `/proc/swaps`, `df -kP`                                                              |
| Processes                  | `ps -e -o pid,ppid,rss,vsz,stat,comm --sort=-rss`; use `args` locally to identify preloads                                      |
| Firmware                   | `luna://com.webos.service.tv.systemproperty/getSystemInfo` with `keys` of `modelName`, `firmwareVersion`, `sdkVersion`, `otaId` |
| Settings                   | `luna://com.webos.settingsservice/getSystemSettings` with `category` and `keys` taken from the JSON above                       |
| Preload                    | `luna://com.webos.service.preloadmanager/getPreloadPolicy` with `{}` and `/var/preferences/webos-preload-manager-conf.json`     |
| Home Chooser               | `luna://org.webosbrew.homechooser.service/getInfo` with `{}`                                                                    |

<details>
<summary>Raw memory, swap and selected filesystem rows</summary>

```text
MemTotal:        2018728 kB
MemFree:           54832 kB
MemAvailable:     329704 kB
Buffers:            4220 kB
Cached:           302040 kB
SwapCached:          792 kB
SwapTotal:        614396 kB
SwapFree:         328140 kB

Filename     Type       Size    Used    Priority
/dev/f2io-0  partition  614396  286256  -2

Filesystem     1024-blocks     Used  Available Capacity Mounted on
/dev/root          1619840  1619840          0     100% /
/dev/mmcblk0p56     989032   401028     520420      44% /var
/dev/mmcblk0p61    6035468  1975528    4043556      33% /media
```

</details>

Cold boot, standby wake, app startup and interaction latency, HDMI-CEC timing, and physical acceptance are pending an owner-approved TV-free window under [#135][startup] and [#139][acceptance].
No conclusion about responsiveness follows from this resource snapshot alone.

[spec]: https://github.com/fveracoechea/homescreen/issues/118
[snapshots]: https://github.com/fveracoechea/homescreen/issues/120
[startup]: https://github.com/fveracoechea/homescreen/issues/135
[acceptance]: https://github.com/fveracoechea/homescreen/issues/139
[dns]: https://github.com/fveracoechea/dotfiles/commit/1291e174661cfb09f9c4f20fd7ca911bca8c88fa
