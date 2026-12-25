# LG C3: lg-debloat and Homescreen

Checked 2026-12-25 against upstream source. No TV was accessed.

The owner already installs Moonlight and Homescreen through Dev Manager. **Keep LG Home and try a [Quick Access shortcut][quick] for Homescreen first.** Shortcut eligibility remains unverified. [lg-debloat][tool] requires an already-rooted TV, Homebrew Channel and root SSH. Developer Mode alone is insufficient. The [upstream case study][scope] used webOS 4.x, not a [C3 running webOS 23][c3].

## What cleanup touches

On an already-rooted set, preview `plan` with the default `conservative` profile. It targets advertising, shop and demo tiles, browser/Assistant/tips preloading and supported settings including promotions, Live Plus and recommendations. `minimal` hides more apps, including media viewers and diagnostics. [Target lists][targets] · [Planner][plan]

The planner protects Settings, Quick Settings, Live TV, input selection and HDMI apps from hiding. It lists no changes to Bluetooth pairing, AirPlay, sound output, picture calibration or Wi-Fi/Ethernet configuration. Leave `--disable-auto-power-sync` off to preserve HDMI power behavior. Skip the [manual AirPlay scripts][airplay]: they explicitly disable AirPlay and HomeKit. These are source-level observations, not compatibility guarantees. Before and after reboot, compare Bluetooth reconnect, AirPlay playback, HDMI switching, audio output, picture presets and network access against their pre-change behavior. [Targets][targets] · [Planner][plan]

## Can this app become Home?

Cleanup does not remap Home. Upstream recommends Luma, but [Home Chooser][chooser] accepts other launchers. Our [build](../../packages/tooling/src/build/build.ts) copies [the manifest](../../apps/tv/webos/appinfo.json) unchanged. `com.homescreen.launcher` lacks `"appCategory": ["home"]`, so [the chooser rejects it][eligibility]. A future build would need that declaration and testing of Back at the top level and repeated Home presses. The additional launcher API permission is separate from selection. [Launcher contract][contract]

Select LG Home again in Home Chooser to undo the assignment. Test power-on separately: LG documents [Home or the last external input][power] for remote startup, not an arbitrary app.

## Firmware and rollback

Turn off **Settings → Support → Software Update → Auto Update** to stop automatic installation. [LG also documents manual and USB updates][updates]. For host blocking alone, Homebrew Channel has its own [Block system updates switch][switch]. `--block-updates` adds that flag to the cleanup plan. [Homebrew’s service][service] attempts to disable `softwareUpdateEnable`; [its startup script][startup] maps four LG update hosts to loopback on reboot. Flag readback does not prove all update paths are blocked. Early boot may precede the block, and normal security fixes are blocked too. [Update policy][policy]

Keep the TV-bound `private/universal-state.json`. Check `status` after reboot for changes the TV reset. Preview `restore --dry-run`, then `restore`, reboot and recheck Auto Update. [Restore][restore] removes its optional hook first, refuses conflicting edits to journaled entries and restores the original software-update setting only if captured. It cannot undo separate Homebrew changes, manual scripts or installed firmware. [Recovery guide][tool]

[quick]: https://www.lg.com/uk/lg-experience/lg-lab/magic-remote-user-guide/
[tool]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/README.md
[scope]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/docs/reference.md#L1-L16
[c3]: https://www.lg.com/us/support/product/lg-OLED55C3AUA.AUS
[targets]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/lg-debloat.py#L26-L100
[plan]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/lg-debloat.py#L484-L638
[airplay]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/docs/reference.md#L184-L205
[chooser]: https://github.com/webosbrew/home-chooser/blob/cb4ae46ed30540337b814b92eed6a723e49cbb6f/README.md
[eligibility]: https://github.com/webosbrew/home-chooser/blob/cb4ae46ed30540337b814b92eed6a723e49cbb6f/service/src/service/launcher.c#L110-L125
[contract]: https://github.com/webosbrew/home-chooser/blob/cb4ae46ed30540337b814b92eed6a723e49cbb6f/docs/launcher-api.md#L13-L45
[power]: https://www.lg.com/us/support/help-library/lg-tv-choosing-your-power-on-screen--20154564868839
[updates]: https://www.lg.com/ca_en/support/product-support/troubleshoot/help-library/cs-CT52001643-20150151303053/
[switch]: https://github.com/webosbrew/webos-homebrew-channel/blob/6b2cd2e775dbb52921b7aff9ec5188d6c61c4f27/frontend/views/SettingsPanel.js#L50
[service]: https://github.com/webosbrew/webos-homebrew-channel/blob/6b2cd2e775dbb52921b7aff9ec5188d6c61c4f27/services/service.ts#L576-L590
[startup]: https://github.com/webosbrew/webos-homebrew-channel/blob/6b2cd2e775dbb52921b7aff9ec5188d6c61c4f27/services/startup.sh#L62-L76
[policy]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/docs/reference.md#L258-L268
[restore]: https://github.com/ChrisTitusTech/lg-debloat/blob/56bb128698be47fdcd485ffb176110ca64f9b98b/lg-debloat.py#L1061-L1129
