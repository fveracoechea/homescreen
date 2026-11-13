# React and Preact desktop baseline

The prototypes compare React and native Preact with their official TanStack Query adapters.
They do not establish which framework uses fewer resources on the owner's LG C3.

Preact retained about 39% less JavaScript heap and made favorite tiles ready about 21% sooner in this fixture.
CPU differences were small and workload-dependent.
Total browser-tree PSS differed by less than 1%, with overlapping sample ranges.
These results justify a Preact device trial, not a change to the framework proposal in #1.

## Results

Values are medians across six fresh-process samples per framework.
Bracketed values are the observed minimum and maximum, not confidence intervals.
CPU values are accumulated process CPU milliseconds for equal completed work, not elapsed wall time or CPU percentages.

| Metric | React | Native Preact |
| --- | --- | --- |
| Favorites ready, ms | 111.7 [101.5, 119.4] | 88.3 [80.3, 95.9] |
| Startup renderer CPU, ms | 305 [290, 310] | 280 [270, 290] |
| Five-second idle renderer CPU, ms | 10 [10, 20] | 15 [10, 30] |
| 180 navigation keys renderer CPU, ms | 550 [540, 560] | 535 [520, 550] |
| 120 cache updates renderer CPU, ms | 330 [320, 340] | 315 [280, 330] |
| Ten dialog cycles renderer CPU, ms | 70 [60, 80] | 75 [70, 80] |
| Retained V8 heap after GC, MiB | 1.949 | 1.190 |
| Final renderer PSS, MiB | 367.96 [358.29, 369.28] | 364.10 [355.94, 364.74] |
| Final browser-tree PSS, MiB | 726.93 [721.54, 729.05] | 722.29 [719.20, 724.43] |
| Production JavaScript, decimal kB | 260.725 | 55.115 |
| JavaScript gzip size, decimal kB | 81.103 | 18.655 |

The retained-heap difference was about 0.759 MiB in every measured pair.
This is the clearest memory result; it is not a 39% reduction in total RAM.
Preact used less navigation CPU in five of six pairs and less update CPU in five, with one tied update pair.
Idle and dialog CPU did not consistently favor Preact, and many CPU ranges overlap.
No significance test or long-duration stability claim follows from this pilot.

Every measured sample finished with 198 focus moves, 132 committed home revisions, eleven completed dialog cycles, and closed details.
Those totals include the identical eighteen-move, twelve-update, one-dialog warm-up.
All samples rendered the same 46 controls and 36 posters without browser errors.

## Conditions

- Bun 1.4.4 drives Chromium 151 through `Bun.WebView` on Linux.
- The same production UI, styles, local SVG artwork, data, and query policies run in each build.
- React/ReactDOM 19.3.1 uses React Query 5.107.1.
  Native Preact 11.2.0 uses Preact Query 5.107.1, without `compat` or Signals.
- Both adapters resolve Query core 5.107.1.
  Neither application uses a component compiler or manual memoization.
- The runner enforces a 1920×1080 inner viewport and device scale factor 1.
- One warm-up pair is discarded; six measured pairs alternate React-first and Preact-first order.
  Each sample has its own Bun subprocess, Chrome process, and temporary profile.
- Browser caching is disabled; the operating system's disk cache is not reset.
- Each sample measures startup, warms interactions, then runs five seconds of idle, 180 native navigation keys, 120 cache updates, and ten dialog cycles.
- CPU, JavaScript heap, and Linux PSS have separate definitions and checkpoints.
  The final retained-heap sample follows forced GC, outside the CPU intervals.

From `prototypes/framework-comparison`, the recorded run uses:

```sh
nix shell nixpkgs#chromium --command env OUTPUT=../../docs/research/results/2026-11-13-desktop bun scripts/benchmark.ts
```

Raw samples and the machine-readable summary are outside Git at `/tmp/opencode/homescreen-framework-results/raw.json` and `/tmp/opencode/homescreen-framework-results/summary.json`.
They were moved there after collection; the command above records the original invocation.
The tables here preserve the findings in Git.
See the [runner instructions](../../prototypes/framework-comparison/README.md) to reproduce the comparison.
The machine was an AMD Ryzen 5 7600X under the `powersave` governor.
The raw file records initial system load, exact browser build, dependency versions, artifact hashes, and the lockfile hash.

The original `sourceSha256` field is invalid: a source-file glob matched no files and produced the empty-input digest.
The original raw files remain unchanged rather than silently correcting recorded metadata.
Use the archived measured sources and valid artifact hashes for this run's provenance.
A follow-up metadata-only fix makes future runs reject an empty source list.
The measured source snapshot is commit [`2d213be`](https://github.com/fveracoechea/homescreen/commit/2d213be).
The metadata fix does not change the application, browser sample worker, or measured bundles.

| Artifact | SHA-256 |
| --- | --- |
| React JavaScript | `74d1e8588ca5dce1855bc2bc4595bb3b893afde968beb12dee57f841ad1b1e92` |
| Preact JavaScript | `89b319b96c88a478c48e08375111231a03e48f03ec4cfe96734ec2c0548b6c8f` |
| Shared stylesheet | `c69f901c52153f0fd6a2959dd6a9ff9b09855385bdf9145e5d9bde0c9910e9af` |
| Bun lockfile | `1af857825a83bf995b4966f14a60572c81fb32d15844ef7510a84fc4275dbec4` |

## Validation and limits

Both builds passed TypeScript checks and production builds with mixed-runtime rejection enabled.
Bun.WebView checks passed native directional focus, Enter selection, Escape dismissal, focus restoration, and pointer-driven cache updates.
Favorites remained usable with a failed recommendation query.
The benchmark also checks completed work, committed cache revisions, actual focus, dialog state, and matching fixture content.

This is a fixed-work desktop pilot on a shared workstation, not a controlled TV experiment.
WebView's default Chrome flags disable GPU acceleration.
Native CPU readings have 10 ms tick granularity, and endpoint process accounting can miss short-lived processes.
PSS includes browser overhead and shared-page attribution; it is not JavaScript heap or exclusive application RAM.
The runner samples memory at checkpoints rather than continuously, so it does not report peak RAM or establish leak freedom.

Navigation uses imperative DOM focus rather than framework state updates.
Its results cannot establish a rendering advantage by themselves.
Navigation latency includes native-input driver round trips and two frame opportunities, not displayed-frame timing.
Updates and dialog actions run inside the page and have a different latency scope.

The fixed 250 ms query delay is intentional fixture latency, not a framework speed result.
The build targets Chrome 100 for this desktop experiment, not the unknown installed C3 engine.
Spotlight, mutation pending/error flows, real services and artwork, packaged IPKs, background behavior, resume, and the physical remote remain untested.

Before changing #1, repeat representative workloads on the actual TV with matched packaging and recorded platform/engine details.
See the [primary-source research](react-preact.md) for that validation plan.
