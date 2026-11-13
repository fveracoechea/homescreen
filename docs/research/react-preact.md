# React versus Preact CPU and memory comparison

Research for [issue #1](https://github.com/fveracoechea/homescreen/issues/1), checked on 2026-11-13.
The repository has no production application yet.
This note specifies a fair experiment; it contains no measured results or claim that either framework wins.
The [desktop baseline report](react-preact-results.md) contains the completed prototype measurements.
The controls below are recommendations except for the explicitly labelled implemented Bun.WebView methodology.

## What the comparison can decide

Compare these production stacks using shared dashboard source and each framework's real Query providers and hooks:

| Build | Renderer and application hooks | Query adapter | Query core |
| --- | --- | --- | --- |
| React | `react`, `react-dom/client` | `@tanstack/react-query@5.107.1` | `@tanstack/query-core@5.107.1` |
| Native Preact | `preact` renderer, `preact/hooks` | `@tanstack/preact-query@5.107.1` | `@tanstack/query-core@5.107.1` |

Use local fixture `queryFn` implementations instead of live TMDB or Home Assistant requests.
Neither measured build includes `preact/compat`, Signals, React Compiler, or an equivalent component optimizer.
The shared application code has no manual memoization; leave the official libraries' internal optimizations unchanged.

This measures the renderer and official Query adapter together, not an isolated renderer difference.
Shared Query core controls the cache implementation, but adapter subscriptions and framework scheduling can still differ.
Attribute results to the tested stacks, not exclusively to rendering algorithms.

This tests a plausible replacement for the React stack proposed in issue #1, not the smallest possible Preact application.
A result applies to these versions, dependencies, fixtures, and browser, not to every React or Preact application.
Keep React as the existing proposal unless representative device measurements and compatibility checks justify changing it.

Bundle size is a separate result from CPU time and memory use.
Record raw and compressed production bytes, but do not convert byte savings into an assumed runtime saving.
Packaged `file:` loading also differs from downloading compressed JavaScript over HTTP.

## Compatibility and production requirements

- TanStack provides an official native `@tanstack/preact-query` adapter.
  Its installation guide states Preact v10+ support.
  Published `5.107.1` metadata declares `preact: ^10.0.0 || ^11.0.0-0` and depends on `@tanstack/query-core@5.107.1`.
  React Query `5.107.1` depends on that same core version and declares React 18/19 peers.
  Pin both adapters and the resolved core to `5.107.1`; no custom native Query integration is required.
  [Preact Query installation](https://tanstack.com/query/latest/docs/framework/preact/installation), [Preact adapter metadata](https://registry.npmjs.org/@tanstack/preact-query/5.107.1), [React adapter metadata](https://registry.npmjs.org/@tanstack/react-query/5.107.1)
- The published Preact adapter's `useBaseQuery` imports `preact/hooks` and Query core.
  Its local `useSyncExternalStore` implementation explicitly avoids importing `preact/compat` and its side effects.
  The React adapter uses React's `useSyncExternalStore` instead.
  This is an official adapter difference that remains part of the stack comparison.
  [Published Preact hook](https://unpkg.com/@tanstack/preact-query@5.107.1/src/useBaseQuery.ts), [Published Preact subscription implementation](https://unpkg.com/@tanstack/preact-query@5.107.1/src/utils.ts), [Published React hook](https://unpkg.com/@tanstack/react-query@5.107.1/src/useBaseQuery.ts)
- Native Preact uses browser events rather than React's synthetic event system.
  Keep shared handlers within equivalent semantics, such as `onInput` for input changes; verify behavior instead of assuming API identity.
  [Preact differences](https://preactjs.com/guide/v11/differences-to-react/)
- Import native hooks from `preact/hooks` and render with `preact`, not a React-to-compat alias.
  Configure the matching JSX runtime and select each official Query adapter through a small build-specific import boundary.
  Inspect resolved modules and bundles to confirm no compat, mixed frameworks, wrong adapter, or duplicate Query core enters either build.
  Preact's Vite preset documents automatic React aliases, so a preset alone does not prove native-only output.
  [Preact hooks](https://preactjs.com/guide/v11/hooks/), [Preact setup and aliasing](https://preactjs.com/guide/v11/getting-started/)
- Exercise query loading, cache updates, errors, mutations, unmounting, and subscriptions with each official adapter.
  Both installation guides list Chrome 91+ among their browser requirements and warn that older browsers may need transpilation or polyfills.
  Framework peer support does not establish support for the installed TV engine.
  [Preact Query installation](https://tanstack.com/query/latest/docs/framework/preact/installation), [React Query installation](https://tanstack.com/query/latest/docs/framework/react/installation)
- Spotlight's guide calls it useful standalone, but its documented setup still uses React, Enact core, and React decorators.
  Its main implementation imports `Spottable`, whose implementation imports React hooks.
  "Standalone" therefore does not establish a framework-free dependency graph.
  Spotlight remains an untested framework dependency; native Query support does not establish native Spotlight support.
  Keep it outside this comparison unless a native-only integration is verified without introducing compat or React into the Preact build.
  A fixture without Spotlight cannot settle this dependency choice, focus restoration, or pointer/remote integration.
  [Spotlight guide](https://enactjs.com/developer-guide/spotlight/), [Spotlight source](https://github.com/enactjs/enact/blob/develop/packages/spotlight/src/spotlight.js), [Spottable source](https://github.com/enactjs/enact/blob/develop/packages/spotlight/Spottable/Spottable.js)

Serve compiled production artifacts, not a development server with HMR.
Verify production environment replacement and exclude debug imports, framework extensions, query devtools, and profiling builds.
React documents extra StrictMode renders, Effects, and ref callbacks as development-only behaviors with no production impact.
Do not attribute a development-only difference to the production runtime or disable development checks as a product optimization.
[React StrictMode](https://react.dev/reference/react/StrictMode)

React's Profiler adds overhead and is disabled in ordinary production builds.
Use browser-level instrumentation for the comparison; use framework profilers only in separate diagnostic runs.
Preact's `preact/debug` is an explicit debug add-on and should not enter the measured build.
[React Profiler](https://react.dev/reference/react/Profiler), [Preact debugging differences](https://preactjs.com/guide/v11/differences-to-react/#debug-messages-and-errors)

The Query source links above identify published `5.107.1` files; other linked branches and latest documentation can move.
Record exact framework versions, resolved dependencies, and lockfile/build revisions with results.
Source inspection does not assert support for every published release or prove the measured bundle's dependency graph.

## Controlled fixtures

The following controls are experiment recommendations, not claims of existing application behavior.

Use the same component tree, keys, data, DOM, styles, assets, viewport, input sequence, and query policy in both builds.
Change only framework/hook imports, renderer entry setup, official Query adapter selection, and the corresponding JSX configuration.
Keep the import boundary declarative rather than replacing either library's behavior with custom integration code.
Do not add Signals, framework-specific shortcuts, or unequal render optimizations.
Assert final visible state and actual DOM focus, not just that an event handler ran.

Use a small homescreen-shaped fixture with favorite tiles, poster rows, a details dialog, and an HA-style pending action.
Include these separately reported scenarios:

- Cold mount until favorites accept input, independent of query completion.
- Directional navigation and held-key bursts, including scrolling and dialog focus restoration.
- Query completion, repeated cache updates, mutation feedback, errors, and retry behavior while navigation continues.
- Settled foreground idle and repeated mount/unmount or dialog cycles for retention checks.
- A separate artwork-enabled scenario with identical local image dimensions and decode policy.

Use real query hooks with equal fixture values, controlled completion delays, and identical cache/retry/refetch settings.
Record the number of requests, updates, and completed actions so unequal work cannot appear as an optimization.
Do not assume disabling all query behavior represents the proposed dashboard.
Keep network-free stack measurements separate from tests of real services and TV image loading.

## Implemented Bun.WebView methodology

The prototype uses only `Bun.WebView`, not Playwright.
Implementation checks confirmed Bun 1.4.4 with a Chrome 151 backend on Linux; these checks are not a completed benchmark run.

Bun documents one shared Chrome instance per Bun process, with each view creating a tab.
The runner uses `backend: { type: "chrome", url: false }` to prevent attachment to an existing browser.
Each sample runs in a separate Bun subprocess with a fresh temporary Chrome profile, not merely a new view.
Navigation uses native `view.press()` events; fixture updates and dialog cycles use in-page scripts.
Those scripted cycles measure application updates, not native input dispatch or input-to-paint latency.
[Bun WebView](https://bun.com/docs/runtime/webview.md)

`view.cdp()` targets the page session after navigation.
The implementation check confirmed that browser-only `SystemInfo.getProcessInfo` fails through this page-scoped connection.
The runner instead reads Linux descendant-process CPU and memory, alongside CDP `Runtime.getHeapUsage` for the page isolate.
The broader CDP metrics below remain diagnostic recommendations, not a claim that every metric is implemented.
[Bun raw CDP](https://bun.com/docs/runtime/webview.md#cdp)

CPU uses endpoint deltas of `/proc/<pid>/stat` user and system ticks, converted with `getconf CLK_TCK`.
The verified value here is 100 ticks per second, so each reported tick represents 10 ms.
Endpoint accounting omits CPU from processes that exited before the endpoint; process discovery and reads are not atomic.
Small differences can therefore reflect tick quantization or sampling rather than stack behavior.
[Linux proc_pid_stat API](https://man7.org/linux/man-pages/man5/proc_pid_stat.5.html)

Memory sums descendant-process `Pss` from `/proc/<pid>/smaps_rollup`, separately from JavaScript heap bytes.
PSS apportions shared resident pages among their users rather than counting each process's full shared mapping.
The descendant tree excludes processes reparented outside it; its PSS sum is neither GPU-total memory nor complete system attribution.
Sequential reads are not an atomic memory snapshot.
[Kernel proc documentation, PSS and smaps_rollup](https://docs.kernel.org/filesystems/proc.html)

Bun's default Chrome flags include `--headless` and `--disable-gpu`, plus disabled background throttling.
These desktop measurements do not reproduce physical TV rendering, GPU behavior, or webOS lifecycle scheduling.
[Bun Chrome launch flags](https://bun.com/docs/runtime/webview.md#launch-flags)

## CPU measurements through CDP

`Performance.enable` accepts `timeDomain` values `timeTicks` and `threadTicks`.
`Performance.getMetrics` returns named numeric metrics, not a stable list of universally supported counters.
Probe the browser, preserve returned names, and mark unavailable metrics as unavailable rather than zero.
The protocol warns that tip-of-tree definitions change and lack backwards-compatibility guarantees.
[CDP protocol](https://chromedevtools.github.io/devtools-protocol/), [Performance domain definition](https://github.com/ChromeDevTools/devtools-protocol/blob/master/json/browser_protocol.json)

Chromium's implementation supplies the following interpretation.
Check the installed engine before relying on the current implementation's complete metric set.
[Chromium Performance agent](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/inspector/inspector_performance_agent.cc)

| Metric | Report and limitation |
| --- | --- |
| `TaskDuration` | Cumulative renderer main-thread task duration in seconds; use the end-minus-start difference. |
| `ScriptDuration` | Script execution duration in seconds; diagnostic breakdown, not all application work. |
| `LayoutDuration`, `RecalcStyleDuration` | Layout and style duration in seconds; report beside script time. |
| `LayoutCount`, `RecalcStyleCount` | Counts that help explain unexpected DOM/layout work. |
| `ThreadTime`, `ProcessTime`, when present | Thread CPU time and current renderer-process CPU time respectively; neither covers the whole browser or TV. |
| `Timestamp` | Monotonic timestamp in seconds for elapsed-time differences, not a CPU counter. |

With `timeTicks`, task durations measure elapsed time inside tasks, not literal OS CPU consumption.
`threadTicks` uses thread CPU ticks when supported; Chromium returns an error on unsupported platforms.
Record the selected time domain and any fallback rather than combining unlike runs.
Do not sum script, style, and layout durations into `TaskDuration`; they are breakdowns of broader task activity.
Rendering, GPU work, workers, and other processes need separate attribution.

For an interval, report `1000 * ΔTaskDuration` as task milliseconds.
Report `100 * ΔTaskDuration / ΔTimestamp` as main-thread task occupancy with `timeTicks`, not whole-device CPU percent.
If using thread/process CPU deltas, label their scope and clock explicitly.
CDP `SystemInfo.getProcessInfo` defines `cpuTime` as cumulative CPU seconds across all process threads.
Its process-wide scope and availability differ from page-target metrics.
[SystemInfo definition](https://github.com/ChromeDevTools/devtools-protocol/blob/master/json/browser_protocol.json)

Measure response latency separately from accumulated work.
Timestamp input and verify committed DOM/focus changes; a callback or render call returning does not establish a displayed frame.
Use separate traces or device video when confirming input-to-paint behavior.
Keep CDP polling and driver activity equal, and avoid per-event logging inside the measured window.

## Memory measurements and GC

`JSHeapUsedSize` and `JSHeapTotalSize` describe used and allocated V8 heap bytes in Chromium's implementation.
CDP `Runtime.getHeapUsage` explicitly measures the corresponding isolate, not a single Runtime context.
Recent definitions also expose embedder and backing-storage sizes; older engines may not.
Do not silently compare different field sets.
[Chromium Performance agent](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/inspector/inspector_performance_agent.cc), [Runtime definition](https://github.com/ChromeDevTools/devtools-protocol/blob/master/json/js_protocol.json)

**JavaScript heap is not total application memory.**
Chrome distinguishes OS memory footprint from the JavaScript heap and notes that DOM nodes use OS memory.
Heap counters alone cannot establish total savings across decoded images, native browser allocations, GPU resources, and other processes.
Report heap bytes and any OS/device memory figures as separate measurements with their attribution method.
[Chrome memory guide](https://developer.chrome.com/docs/devtools/memory-problems)

Record baseline, settled post-mount heap, sampled workload peak, and post-workload heap at the same checkpoints.
A sampled peak is a lower bound, not a guarantee that no higher peak occurred.
Include DOM node and listener counts when available through `Memory.getDOMCounters`.
[Memory domain definition](https://github.com/ChromeDevTools/devtools-protocol/blob/master/json/browser_protocol.json)

Natural allocation and garbage collection make a single final heap sample misleading.
Use equal settling windows and repeated measurements; report whether GC occurred if traces establish it.
For retained-memory diagnostics, collect garbage through `HeapProfiler.collectGarbage` before both comparable snapshots.
Keep forced GC and heap snapshots outside CPU timing windows and separate from natural-GC workload runs.
Post-GC retained heap does not measure allocation churn, transient peaks, or GC latency.
Avoid inspector object handles and console logs that retain application objects.
[CDP HeapProfiler definition](https://github.com/ChromeDevTools/devtools-protocol/blob/master/json/js_protocol.json), [Chrome GC and retention guidance](https://developer.chrome.com/docs/devtools/memory-problems)

## Run protocol and interpretation

1. Pin builds, browser, browser flags, viewport, assets, and input script.
   Record machine/device details, power conditions, and cache policy.
2. Start a fresh browser process and clean profile for each desktop sample.
   A reload alone does not reset process memory, JIT state, or every cache.
3. Measure cold launch separately from a warmed interaction phase with a fixed warm-up sequence.
   Take metric baselines immediately before the measured work and wait for a verified completion condition.
4. Run both fixed-work and fixed-duration scenarios.
   Fixed-work runs complete the same number of observable actions and report task time, elapsed time, and latency.
   Fixed-duration runs use the same event cadence and report completed work, backlog, latency, and occupancy.
   An unpaced throughput loop must report completed operations; unequal operations cannot establish equal-work efficiency.
5. Use multiple independent repetitions in alternating balanced order, such as AB then BA.
   Fresh processes reduce carry-over, while order balancing reduces warming and thermal bias.
   Save every raw run and failure; report medians, spread, and paired differences rather than one favorable sample.
6. Measure an equal-duration idle scenario separately.
   Long idle tails can make average activity look smaller without reducing the cost of completed work.
   Repeat retention cycles long enough to distinguish growth from ordinary GC timing.

Do not infer a winner when differences overlap run-to-run variation.
If the fixture mostly changes DOM focus without framework state, report that limited renderer involvement.
That may represent a useful navigation design, but does not establish framework-wide equality.

## Physical C3 validation

Discover the installed webOS platform and app engine before choosing targets or interpreting desktop results.
Do not infer the engine from the C3 model year or firmware number.
LG documents `sdkVersion` discovery and `navigator.userAgent`, plus a platform-to-engine mapping.
For example, its table maps webOS 23 to Chromium 94 and webOS 24 to Chromium 108.
Those entries do not identify the owner's installed engine.
[LG web engines](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine)

Record model, `sdkVersion`, firmware, app user agent, build hash, and exact runtime dependencies.
Use equal packaged IPKs and asset/browser targets, not just an HTTP desktop preview.
Validate JavaScript/CSS support and both official Query adapters' behavior on that engine, alongside focus behavior.
Probe CDP support on the TV rather than assuming desktop protocol capabilities.

LG's CLI documents `ares-device` system information and resource monitoring for device or app CPU (%) and memory (KB).
Use app-filtered monitoring where supported to complement heap counters.
The guide does not define those memory figures as RSS/PSS or establish shared/GPU attribution.
Preserve units, CLI version, scope, interval, and availability; do not relabel the figure as total app memory.
[LG CLI, ares-device](https://webostv.developer.lge.com/develop/tools/cli-dev-guide#ares-device)

LG documents `ares-inspect` and a Chrome-based Web Inspector, but its debugging guidance requests an unminified package.
Keep diagnostic packages separate from the normal production baseline and record any inspection-specific build changes.
Use the same instrumentation in both candidates, and confirm responsiveness without an attached inspector too.
[LG CLI, inspectors](https://webostv.developer.lge.com/develop/tools/cli-dev-guide#launch-inspectors), [LG app debugging](https://webostv.developer.lge.com/develop/getting-started/app-debugging)

Test cold launch, return from a streaming app, sustained remote repeats, Magic Remote pointer changes, dialogs, and artwork loading.
LG distinguishes foreground, suspended background, and terminated states.
Do not mix resume with cold-start samples or assume closing a desktop page models TV suspension.
If a fresh TV process cannot be verified, label the run as a relaunch rather than claiming process isolation.
[LG app lifecycle](https://webostv.developer.lge.com/develop/getting-started/app-lifecycle)

The decision needs acceptable input latency, cold/resume behavior, sustained memory behavior, and verified dependency compatibility on the actual TV.
Desktop CDP results can identify candidates and regressions; they cannot prove a C3 CPU or memory advantage.
