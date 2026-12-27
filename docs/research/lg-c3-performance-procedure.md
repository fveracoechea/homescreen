# LG C3 performance measurement procedure

The [passive pre-cleanup capture](lg-c3-passive-baseline.md) did not control the foreground app, input, or activity. It is useful context, but it is not the idle baseline for [#120](https://github.com/fveracoechea/homescreen/issues/120). Run this procedure in an owner-approved window before changing preload settings, and repeat it after the change. No controlled idle baseline or hardware timings have been recorded by this implementation.

## Capture idle resources

1. Keep the same TV, firmware, webOS version, installed apps, Default Home, foreground screen, HDMI devices, network, and startup method. Record those conditions privately. Keep connected sources idle with no CEC activity, playback, casting, downloads, or other viewers. If an uncontrolled task runs, record the interruption and repeat the trial.
2. For the cold-start idle series, start each trial from a confirmed OS boot, put the TV on the same foreground screen and wait five minutes without input. Use the same power-on method every time; a standby wake is its own series. Use reported uptime to check that the cold-start samples are within 30 seconds of each other. If measuring after standby wake, instead match the standby interval, time since wake, and prior workload.
3. Capture at the end of the wait via authorized root OpenSSH. Set `HOMESCREEN_STATE_ROOT` to the absolute, private management state root (or use `--state-root`). Use the same `--workload` label only after following the same procedure. An omitted label records an observation but cannot establish comparable conditions.

   ```sh
   homescreen inspect performance --host lg-c3 --workload cold-home-idle-5m-v1 --save baseline
   homescreen inspect performance --host lg-c3 --workload cold-home-idle-5m-v1 --save debloated
   homescreen inspect performance --host lg-c3 --workload cold-home-idle-5m-v1 --compare baseline --json
   ```

   Save `baseline` before cleanup, `debloated` on a matched after-cleanup trial, and run `--compare` on another matched trial. `--compare` measures the TV again. For repeated trials use distinct names, such as `baseline-02`; a name cannot overwrite an earlier capture. Collect at least three trials per state and keep each result so run-to-run variation is visible.

4. Check that the report says `comparable` before interpreting deltas. Comparison requires a matching verified SSH host key, model, firmware, webOS version and operator-supplied workload label. It does not verify the reported workload. An unavailable fingerprint or a changed host key prevents a comparable result. `null` in JSON means unavailable or that no delta was computed. Snapshots and human-readable inventory details are private; share the `--json` report, which omits host-key fingerprints, host and workload labels, and app IDs.

Read available memory (`MemAvailable`), used and total swap, and available space on the `/var` and `/media` mounts in MiB. Uptime is in seconds. OS process counts include sampling overhead and kernel processes; the app-manager list is a separate observation. Look at enabled and allowed runtime preload policies and the actual running apps, since a changed policy does not prove an app stopped. A resource improvement alone does not establish a speed improvement.

## Verify preload changes and native fallbacks

1. Before an owner-approved write rehearsal, save the matched baseline and privately export the Recovery Journal after applying the reviewed profile. Check the Plan for separate persistent and runtime operations. Supported installed Browser, Google Assistant and Tips can have their runtime policy disabled; a persistent operation also needs an existing boolean `allowedApps` entry. A runtime-only result means no persistent change was verified. An unfamiliar setting or missing API is not a reason to replace a file or stop a process.
2. Capture performance before launching other apps. Compare `preloading.current` and `preloading.baseline`: runtime enabled, persistent allowance, and “listed by App Manager” are separate observations. An absent App Manager entry does not rule out OS processes or background services. Promotional apps, Amazon Echo, Google Home, Music, Photo & Video, Cheering TV and Live TV have no managed preload control here; retain their observations and leave their native dependencies in place.
3. After capture, launch Browser directly and load the same known page. Try the native casting routes normally used on the TV, including AirPlay or screen sharing, and start and resume audio/video playback. Rehearse switching to native Live TV without relying on a Homescreen tile. Open native diagnostics and confirm Homebrew Channel, Home Chooser and authorized SSH still provide diagnostic and recovery access. Record pass, fail or unverified for each exercised capability.
4. Confirm an OS reboot using uptime, repeat the matched capture, and run `homescreen status` against the same profile. Record which runtime settings drifted and which recognized persistent entries stayed at their verified values. Rehearse a restore from the Recovery Journal and verify the recorded fields and native fallbacks again. No hardware verification has been performed for these preload controls.

## Measure app launch, startup, and interaction separately

Use an external camera at a fixed frame rate (for example 60 fps), framing the remote and TV together. Use the same remote, target app/version, starting screen, account, network and settings in the before and after series. Record the start and finish frame and compute elapsed time from the frame difference. Repeat each scenario at least five times per state; report the median and range, including timeouts and failures.

| Scenario             | Start                                                                                          | Finish                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Cold startup         | Press Power from the same confirmed powered-down state                                         | First usable Home or input screen, confirmed by the same visible D-pad response |
| Standby wake         | Press Power after the same standby interval                                                    | First usable Home or input screen, using the same check as cold startup         |
| App launch           | Press OK on the same app tile from the same settled screen                                     | First usable app screen (record the exact visual milestone for that app)        |
| Home and interaction | Press Home from the same foreground app, or press the same D-pad direction from the same focus | The expected Home focus appears, or focus visibly moves to the expected tile    |

For app launches, keep separate series for a first launch after boot and a repeat launch during the same session. Record whether the app already appears in App Manager; preloading is part of the result. Do not close native processes or toggle settings just to force a timing run. Keep automatic HDMI-CEC startup separate from remote Power trials. Record the observed screen and the reason if a trial does not reach its finish condition.
