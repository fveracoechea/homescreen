# React and Preact resource prototypes

Throwaway implementations for [issue #1](https://github.com/fveracoechea/homescreen/issues/1).
The question is whether React or native Preact uses less CPU and memory for the same homescreen workload.
This is a performance experiment, not two competing visual designs or a production scaffold.
Keep it on `prototype/react-preact-benchmark`, outside `main`.

## Run the prototypes

Use Bun 1.4.4 or the exact version recorded with a result.
Do not use npm, pnpm, or Yarn.

```sh
cd prototypes/framework-comparison
bun install --frozen-lockfile
bun start
```

- React: http://127.0.0.1:4173/react/
- Native Preact: http://127.0.0.1:4173/preact/
- Add `?fail` to either URL to fail the recommendation query without blocking favorites.
- Use arrow keys and Enter, or click tiles.
- Escape closes details and restores focus.

`bun start` runs Vite's production build through Bun and serves the artifacts with `Bun.serve`.
It does not measure the development server.
The server listens on loopback only.

## What stays equal

Both builds compile the same `src/dashboard.tsx`, fixtures, workload, and stylesheet.
Only the renderer, hooks, JSX runtime, and official Query adapter differ.
Vite aliases select these at build time, not inside a measured page.
The build rejects mixed runtimes and rejects `preact/compat` in the Preact bundle.
TypeScript checks the shared source against each framework separately.

| React | Preact |
| --- | --- |
| `react` and `react-dom` 19.3.1 | Native `preact` and `preact/hooks` 11.2.0 |
| `@tanstack/react-query` 5.107.1 | `@tanstack/preact-query` 5.107.1 |
| React JSX runtime | Preact JSX runtime |

Both adapters use `@tanstack/query-core` 5.107.1.
Neither build uses React Compiler, manual memoization, Signals, StrictMode, framework devtools, or a profiling build.
This measures renderer-plus-adapter stacks, not isolated renderer internals.

The fixture has six favorites, three rows of twelve local SVG posters, four home controls, and a details dialog.
Recommendations resolve after a fixed 250 ms delay.
The query policies disable retries and automatic refreshes, with identical infinite stale time.
Favorite selection, home controls, and connection status are in-memory simulations.
No TMDB credentials, artwork, Home Assistant instance, webOS calls, or persistence are involved.

The layout uses a shared slate palette, local system fonts, and visible focus outlines.
It has no animations, downloaded fonts, image services, or framework-specific visual treatment.

## Measure with Bun.WebView

The current runner requires Linux, Bun 1.4.4, `getconf`, and installed Chromium.
Bun finds Chromium on `PATH`; alternatively set `BUN_CHROME_PATH`.
No Playwright or Puppeteer dependency is needed.

```sh
bun run check
bun run benchmark
```

On NixOS, if Chromium is not on `PATH`:

```sh
nix shell nixpkgs#chromium --command bun run benchmark
```

The defaults run one discarded pair and six measured pairs in alternating order.
Each sample starts a fresh Bun subprocess and Chrome process/profile.
The runner sets `url: false`, so WebView cannot attach to an existing personal browser.
It enforces and checks a 1920×1080 inner viewport and device scale factor 1 through CDP.
Each sample measures cold startup, then performs the same short interaction warm-up.

| Phase | Measured work per sample |
| --- | --- |
| Idle | Five foreground seconds without application refresh timers |
| Navigation | 180 native `WebView.press` events, alternating horizontal movement and row changes |
| Updates | 120 Query cache updates, with each committed revision checked |
| Dialogs | Twenty scripted open/close actions, or ten complete cycles |

Actions target a 50 ms cadence and wait for two animation-frame callbacks.
Slower actions extend the run instead of skipping work.
This is fixed work, not a throughput contest or fixed-duration navigation test.
Navigation latency includes driver round trips and two frame opportunities; it is not measured input-to-photon latency.
Update and dialog actions run inside the page, so their latency values have a different scope.
Final counters, actual DOM focus, dialog state, and fixture content must agree.
Timed phases include the shared workload driver and correctness checks, so their CPU time is not isolated framework work.

The runner saves `results.local/raw.json` and `results.local/summary.json`.
Failures produce `results.local/failure.json` rather than a successful partial comparison.
Raw results include discarded runs, fixture signatures, checkpoints, dependency versions, and source/build hashes.
The summary reports medians, minimums, maximums, and paired CPU/heap differences.

```sh
# Short execution check, not decision evidence.
PAIRS=1 WARMUP_PAIRS=0 SCALE=0.1 bun run benchmark

# More repetitions or a longer fixed workload.
PAIRS=10 SCALE=2 OUTPUT=results.local/long bun run benchmark
```

Do not run other browser checks or builds during a comparison.
Repeat the experiment under a quiet, stable power and thermal state before treating small differences as real.

## Interpret the measurements

- CPU time uses Linux process user/system ticks, summed over the WebView's descendant renderer processes or browser process tree.
  It excludes the Bun controller/server and uses the recorded `CLK_TCK` rate.
  Exited/reparented processes can escape endpoint accounting, especially during startup.
- CDP task, script, layout, and style durations are elapsed task work under `timeTicks`, not OS CPU percentages.
- Heap measurements describe the page's V8 isolate, not total application memory.
  One final forced GC occurs after the CPU phases to estimate retained heap.
- Linux PSS apportions shared resident pages across processes.
  Browser-tree PSS is an endpoint sample, not peak RAM, exclusive application memory, or GPU memory.
  Raw results keep the process membership and missing values.
- WebView defaults disable GPU acceleration.
  This desktop, software-rendered comparison does not model an LG C3's hardware graphics path.

Natural memory checkpoints occur before mount, after mount, after warm-up, after each phase, and after the workload.
There is no continuous peak-memory sampler or long-duration leak test.
Directional focus deliberately avoids framework state updates, as issue #1 recommends.
Navigation alone therefore cannot establish a renderer-wide advantage.

## What remains untested

The explicit Chrome 100 JavaScript/CSS target is for this desktop prototype, not a claim of C3 support.
Discover the TV's installed platform and engine before changing targets or packaging IPKs.
Spotlight integration, real images and services, mutation pending/error behavior, background suspension, resume, and physical remote repeat behavior remain separate checks.

Read the [primary-source research](../../docs/research/react-preact.md) for the device validation plan and measurement caveats.
The [desktop baseline report](../../docs/research/react-preact-results.md) records the first six-pair comparison and its provenance caveat.
Do not change the framework proposed in #1 from desktop results alone.
