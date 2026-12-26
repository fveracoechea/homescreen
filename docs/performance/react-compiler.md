# TV React Compiler comparison (#143)

## Builds and package sizes

The unmodified baseline is `0829175067b3d78ffe35e0c679cd2f2944308e28`, the `main` revision at the start of this work. It includes #141's immediate focus-ring feedback. The compiler-only revision is `552e36138989b232af8eb299045b95ca071ab2ad`: the ADR amendment, exact compiler tooling pins, frozen dependency tree and shared Vite transform are the only differences. Neither build contains #148 or other #142 optimizations.

| Bytes                             |  Baseline | Compiler only |
| --------------------------------- | --------: | ------------: |
| Production IPK                    | 2,430,358 |     2,446,476 |
| Unpacked TV app, regular files    | 2,962,875 |     3,006,479 |
| All five bundled wallpapers       | 2,173,490 |     2,173,490 |
| Selected local full photo         |   187,790 |       187,790 |
| Wallpaper HTTP transfer at launch |         0 |             0 |
| Entry JavaScript, raw             |   734,721 |       778,325 |
| Entry JavaScript, gzip level 9    |   225,876 |       241,134 |

Both IPKs have identical HTML, CSS and local media. The compiler adds 43,604 raw and 15,258 gzip bytes; the entry is 21,010 gzip bytes below the 256 KiB ceiling. Both packages contain one Chrome-94-target classic IIFE, with eager routes and only `main.js` requested in the browser. Direct file launch, rapid tab reversals and an Explore deep-link reload retained the local entry filename.

The real Vite preview served its stylesheet and emitted `react/compiler-runtime` calls for `App.tsx` and the `.ts` hook `useLaunch`. A separate logger run using the same stable preset reported 98 successful transforms: the shell, Home wallpaper and rail, `PosterCard`, Explore, `useTitles`, `Controls`, `Results` and the Launcher hook were among them. It emitted no skip or error events in those paths. Inference does not compile ordinary helpers; function execution and memoization effectiveness are separate from successful transformation.

## Launch

Times are median / nearest-rank p95 in milliseconds from the document navigation origin. Headless Chromium 159.0.8154.112 and Bun 1.5.0 ran on Linux x86_64 6.18.37, AMD Ryzen 5 7600X, at the LG C3 app viewport of 1920 × 1080, 100% scale, normal motion, GPU disabled. Each sample opened the production file in a new browser and disposable profile with HTTP cache disabled; host file caches were left as-is. The arms alternated order. The same first Nord photo (`e399ff984af6b0d5.webp`, Snow-capped peaks and clouds) was selected in both arms. A separately timed `Image.decode()` probe can share the local resource with the CSS background; it measures explicit decode readiness, not a compositor timestamp.

| Launch metric                                                  | Baseline (n=20) | Compiler only (n=20) |
| -------------------------------------------------------------- | --------------: | -------------------: |
| First contentful paint                                         |   302.0 / 320.0 |        300.0 / 320.0 |
| Favorite DOM focus                                             |   209.5 / 225.3 |        214.1 / 230.7 |
| Usable Launcher, focusable Favorite sampled in rAF             |   233.1 / 249.3 |        236.4 / 254.9 |
| First usable Discovery rail, populated controls sampled in rAF |   293.3 / 318.5 |        298.1 / 318.9 |

In the separate decode run (10 per arm), the first full photo decoded at **230.0 / 308.5 ms** on baseline and **228.2 / 252.4 ms** with the compiler. These are independent of the Launcher timing above.

Every launch sample activated the YouTube Favorite using a real Enter key and verified the app's native-launch request reached a deterministic stand-in webOS bridge. Weather and Discovery used local, deterministic RPC responses injected at the browser boundary. Holding both remote sections for 1,800 ms still allowed the Favorite to activate before either became ready (2/2 per arm). Replying with HTTP 503 also allowed activation (2/2 per arm); the failure arm had no Discovery readiness time.

The matched set does not show a meaningful FCP change. Launcher and Discovery medians moved by a few milliseconds, within the observed desktop run-to-run variation. These timings do not predict installed LG C3 performance.

## Populated screens

These production numbers use browser-visible DOM/rAF samples, not React render times. Search includes the two input gaps, the existing coalescing delay and fixture response; append includes the 100 ms fixture delay. The interaction timing includes the browser driver's dispatch. Directional timing starts at capture-phase keydown in the browser and ends at the first rAF that sampled the new ring.

| Normal-motion metric                               | Baseline median / p95 (n) | Compiler only median / p95 (n) |
| -------------------------------------------------- | ------------------------: | -----------------------------: |
| Trending category: click to updated rail           |          95.6 / 139.7 (8) |               95.7 / 109.8 (8) |
| Search: first press to latest result set           |         465.3 / 509.2 (8) |              447.9 / 448.2 (8) |
| Append page two: trigger to populated grid         |         119.1 / 119.5 (8) |              119.1 / 119.4 (8) |
| Append page three: trigger to populated grid       |         119.2 / 131.5 (8) |              119.0 / 119.2 (8) |
| Append page two: fixture reply to populated grid   |           10.5 / 11.4 (8) |                11.4 / 12.0 (8) |
| Append page three: fixture reply to populated grid |            8.2 / 18.8 (8) |                11.2 / 12.0 (8) |
| 24 titles: keydown to sampled ring                 |           1.8 / 15.8 (32) |                1.8 / 13.1 (32) |
| 48 titles: keydown to sampled ring                 |            2.1 / 5.6 (32) |                 2.1 / 6.0 (32) |
| 72 titles: keydown to sampled ring                 |           2.5 / 16.1 (32) |                 2.4 / 5.0 (32) |
| 24 titles: keydown to last scroll event            |            1.7 / 2.1 (16) |                1.7 / 12.9 (16) |
| 48 titles: keydown to last scroll event            |           1.9 / 15.4 (16) |                 1.9 / 2.6 (16) |
| 72 titles: keydown to last scroll event            |           2.3 / 20.1 (16) |                 2.3 / 3.1 (16) |

Median updates were close for category, append and focus. The compiler arm finished search about one frame sooner in this sample. The eight samples are insufficient to establish a durable tail-latency gain. The scrolling subset uses the two vertical presses per launch; the last observed scroll event is a settle proxy. Frame gaps over 25 ms had median and p95 of zero in both arms at each title count.

The first sampled frame showed the new ring and cleared the previous ring on all 96 normal-motion presses and all 48 reduced-motion presses per arm. Reduced-motion ring medians at 24, 48 and 72 titles were 1.7, 2.2 and 2.6 ms on baseline and 1.8, 2.0 and 2.5 ms with the compiler (16 samples per size per arm).

### Frame presentation

In a separate trace run, the keydown and first focus rAF marks were joined to Chromium's `AnimationFrame::Presentation`, as in #141. All 12 presses per size and arm had a matching presentation event. Times are median / p95 in milliseconds. Trace costs are summed per press over the sample interval.

| Titles | Keydown to presentation, baseline → compiler | Scripting (`FunctionCall`), baseline → compiler | Style (`UpdateLayoutTree`), baseline → compiler | Paint, baseline → compiler |
| -----: | -------------------------------------------: | ----------------------------------------------: | ----------------------------------------------: | -------------------------: |
|     24 |                    10.8 / 22.5 → 10.2 / 24.6 |                           3.0 / 3.7 → 3.0 / 3.5 |                           0.9 / 1.2 → 0.8 / 1.1 |      0.8 / 1.0 → 0.8 / 1.0 |
|     48 |                     10.9 / 14.2 → 9.5 / 11.3 |                           3.5 / 5.3 → 3.3 / 4.0 |                           0.9 / 1.2 → 0.8 / 1.1 |      1.0 / 1.4 → 1.0 / 1.1 |
|     72 |                    11.6 / 13.9 → 12.1 / 14.0 |                           3.9 / 4.6 → 4.0 / 5.3 |                           1.1 / 1.4 → 1.1 / 1.3 |      1.2 / 1.6 → 1.2 / 1.8 |

Neither arm emitted a Chromium `DroppedFrame` event in these intervals; the `Layout` event duration had median and p95 below 0.05 ms per press in both arms at every size. The presentation sample does not establish a directional speedup.

### React diagnostics

Five separate runs per arm used the production profiling renderer and function counters inserted **after** Vite's compiler transform. Function attempts can include renders React never commits. Render cost is the root `<Profiler>` callback's `actualDuration`. Commit cost is the profiling renderer's `Commit` timestamp span; React omits zero-length spans, so commit counts can differ from the number of render samples. Neither measures frame presentation.

| Change                            | PosterCard attempts per run, both arms | React render ms, median / p95 (n), baseline → compiler | React commit ms, median / p95 (n), baseline → compiler |
| --------------------------------- | -------------------------------------: | -----------------------------------------------------: | -----------------------------------------------------: |
| Trending category                 |                                     13 |                        1.4 / 2.5 (20) → 0.7 / 2.0 (20) |                        0.3 / 0.7 (18) → 0.2 / 0.4 (20) |
| Search                            |                                     96 |                        0.4 / 2.7 (65) → 0.1 / 2.8 (65) |                        0.2 / 2.0 (49) → 0.1 / 2.2 (37) |
| Page two pending                  |                            72 existing |                        1.7 / 3.3 (20) → 0.4 / 1.4 (20) |                        0.4 / 0.7 (15) → 0.1 / 0.5 (15) |
| Page two arrival                  |                   24 existing + 24 new |                          3.8 / 4.7 (5) → 3.2 / 3.9 (5) |                          0.6 / 0.8 (5) → 0.5 / 0.7 (5) |
| Page three pending                |                           144 existing |                        2.1 / 3.2 (20) → 0.8 / 1.9 (20) |                        0.4 / 0.7 (17) → 0.1 / 0.3 (16) |
| Page three arrival                |                   48 existing + 24 new |                          4.0 / 4.6 (5) → 3.4 / 4.1 (5) |                          0.8 / 0.9 (5) → 0.6 / 0.6 (5) |
| Directional batch at 24, 48 or 72 |                                      0 |                              No React renders recorded |                              No React commits recorded |

Counts were identical across all five runs per arm for the measured poster paths, even though the profiler reported less work within several renders. Trending still reached the shell twice but stopped re-running `AppTiles` (one call to zero); search still reached the shell six times. Compiler inference did not eliminate repeated attempts on existing Explore posters. This leaves the subscription and pagination workloads available as independent targets for #145 and #146.

## Integrated verification

`bun run quality` passed after merging integration tip `1000d8b4603222d21af4d9342270498993d99fb8` into the ticket branch at `ca9d01c`: 530 Bun tests and 45 browser cases. The integrated production IPK also built, with one JavaScript entry at 786,447 raw and 247,094 gzip-9 bytes. The entry loaded directly and its Favorite still activated in a reduced-motion test with remote requests failed. The integrated package includes #144 and #148 and was excluded from the matched comparison.

## Reproduction

Run from the repository root on each named revision. The frozen flake uses nixpkgs `a349d4b3ce421fa2a68b233bf13609665ebf0884`. The measurement used Chromium 159.0.8154.112 explicitly via `BUN_CHROME_PATH`; the flake development shell may select a different patch version.

```sh
# Open each build revision in turn. Set ARM=baseline on 0829175 and ARM=compiler on 552e361.
EVIDENCE=/tmp/opencode/homescreen-spec142/evidence/143
nix build .#tv-ipk --out-link "$EVIDENCE/$ARM-ipk"
mkdir -p "$EVIDENCE/$ARM"
ar p "$EVIDENCE/$ARM-ipk/"*.ipk data.tar.gz | tar -xzf - -C "$EVIDENCE/$ARM"

# A packaged build contains the following relative entry path.
ENTRY=usr/palm/applications/com.homescreen.launcher/index.html
BASELINE="$EVIDENCE/baseline/$ENTRY"
COMPILER="$EVIDENCE/compiler/$ENTRY"
bun "$EVIDENCE/package-sizes.ts" "$EVIDENCE/$ARM-ipk/"*.ipk "$EVIDENCE/$ARM/${ENTRY%/*}" \
  e399ff984af6b0d5.webp 7e298a40398ccb68.webp 9bac4245295c67a8.webp \
  57d71ae9c5e0905d.webp f2420c334a3d679b.webp
export BUN_CHROME_PATH=/path/to/chromium-159.0.8154.112/bin/chromium
bun "$EVIDENCE/workload.ts" compare launch no-preference 20 "$EVIDENCE/matched-launch.json" "$BASELINE" "$COMPILER"
bun "$EVIDENCE/workload.ts" compare interaction no-preference 8 "$EVIDENCE/matched-interaction.json" "$BASELINE" "$COMPILER"
bun "$EVIDENCE/workload.ts" compare interaction reduce 4 "$EVIDENCE/matched-interaction-reduced.json" "$BASELINE" "$COMPILER"
bun "$EVIDENCE/workload.ts" compare decode no-preference 10 "$EVIDENCE/matched-decode.json" "$BASELINE" "$COMPILER"
bun "$EVIDENCE/workload.ts" compare slow no-preference 2 "$EVIDENCE/matched-slow.json" "$BASELINE" "$COMPILER"
bun "$EVIDENCE/workload.ts" compare fail reduce 2 "$EVIDENCE/matched-fail.json" "$BASELINE" "$COMPILER"
bun "$EVIDENCE/workload.ts" compare trace no-preference 3 "$EVIDENCE/matched-trace.json" "$BASELINE" "$COMPILER"

# Diagnostic builds: run once on each revision before comparing; never use them for visible timings.
bun install --frozen-lockfile
bun "$EVIDENCE/profile-build.ts" "$EVIDENCE/profile-$ARM"
bun "$EVIDENCE/workload.ts" compare profile no-preference 5 "$EVIDENCE/matched-profile.json" \
  "$EVIDENCE/profile-baseline/index.html" "$EVIDENCE/profile-compiler/index.html"
bun "$EVIDENCE/summarize.ts" "$EVIDENCE"/matched-*.json

# Verification in the pinned development environment, with the comparison browser selected.
nix develop --no-update-lock-file --command env BUN_CHROME_PATH="$BUN_CHROME_PATH" \
  bun --no-env-file run quality
```

The shared evidence directory contains the workload, compiler logger and sanitized JSON. Its fixtures use the repository's first Discovery rail, a fixed Weather response and three 24-title Explore pages with no remote artwork. It clicks Trending **This week**, loads Explore, tests Right / Left / Down / Up at 24, 48 and 72 titles, then types `abc` with 35 ms gaps. It focuses the last poster to trigger each append and delays page two, page three and search RPC responses by 100 ms. Each direction gets a 380 ms sample for the final scroll event. The workload checks the first sampled focus frame has the fully colored ring and that the previous ring is gone. User-visible timings use the uninstrumented production IPKs; the optional trace samples browser presentation feedback. The profiling build separately counts function attempts and measures React's render and commit phases.

For later integrated workloads that include #148, point both the package API setting and `HOMESCREEN_WORKLOAD_API_ORIGIN` at the same isolated `127.0.0.1` server. The workload continues to fixture RPC traffic and lets real static wallpaper requests reach that server. Its decode probe then samples the first decoded photo layer published by Home; report that separately from this ticket's explicit `Image.decode()` timing. The standalone #148 browser scenarios cover wallpaper cache, rotation and recovery.
