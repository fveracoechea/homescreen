# Integrated TV packaged-browser acceptance (#147)

This is the browser acceptance for [#142](https://github.com/fveracoechea/homescreen/issues/142). The three arms are the original `0829175067b3d78ffe35e0c679cd2f2944308e28`, compiler-only `552e36138989b232af8eb299045b95ca071ab2ad` with bundled wallpapers, and integrated product `9f94056d37bf6a3a4b3cab053fc37163f1a44e2a`. The two subsequent research-document commits on `main` are outside the builds. The [compiler-only protocol](react-compiler.md) and the isolated #144, #145, #146 and #148 comparisons are the attribution controls.

## Production packaging

| Bytes                        |  Baseline | Compiler only | Integrated |
| ---------------------------- | --------: | ------------: | ---------: |
| Default production IPK       | 2,430,358 |     2,446,476 |    276,554 |
| Unpacked TV regular files    | 2,962,875 |     3,006,479 |    842,158 |
| Bundled full wallpapers      | 2,173,490 |     2,173,490 |          0 |
| Entry JavaScript, raw        |   734,721 |       778,325 |    787,494 |
| Entry JavaScript, gzip 9     |   225,876 |       241,134 |    247,372 |
| Selected cold wallpaper HTTP |         0 |             0 |    254,094 |
| Next cold wallpaper preload  |         0 |             0 |    546,758 |

The integrated archive is 88.6% smaller and its unpacked app is 71.6% smaller than baseline. The local script is 52,773 raw bytes larger and has 14,772 bytes of headroom against the 256 KiB gzip ceiling. The local-HTTPS IPKs used for the launch comparison have the same archive structure and differ in the configured origin; the table uses the default IPKs. The original and compiler-only selected photo occupies 187,790 local bytes. Network figures are wallpaper response payloads, excluding headers and the TLS connection. The two HTTP responses appeared in every integrated cold sample; a separate cold run per arm checked the browser's received body bytes and completion of both downloads. The warm scenario saw no wallpaper bytes reach the browser from the server after revisiting Home and rotating to the next photo in the same profile. All five server WebPs total 3,262,636 bytes; ordinary rotations can transfer other photos.

The integrated package includes five local PNG blurs and their five hash references. Regenerating from the five preserved originals with `Bun.Image.webp({ quality: 90 })` produced byte-identical full files and the same preview map. The packaged app server served one 1920 × 1080 WebP per hash with `public, max-age=31536000, immutable`; unknown paths and non-GET requests returned 404. There were no 1440p or 4K requests. The browser launched the actual unpacked `file:` entry with a loopback HTTPS origin and trusted test CA, with the packaged server running in an empty working directory. This setup does not verify deployment at the default origin.

All three production IPKs have one `main.js` and one classic `<script defer src="./main.js">`. The production build targets `chrome94` with route splitting disabled. A separate sandboxed Chromium **94.0.4595.0** smoke run loaded the integrated default package directly from disk, activated the Favorite through the fixture bridge with remote data failing, reversed screens, and reloaded Explore on the same entry file. The browser requested only `main.js`. The comparison timings below use Chromium 159 rather than the old-browser check.

The real Vite preview emitted compiler runtime calls for `App.tsx` and `use-launch.ts`; the default integrated IPK has 97 numeric compiler-cache calls, versus 94 in compiler-only and zero in baseline. The same-preset diagnostic emitted 101 successful transforms, including Home wallpaper, the measured shell and rail code, Explore, `ResultPage`, and `PosterCard`. It reported one skipped compilation with a diagnostic for `Controls`: the layout effect synchronizes the uncontrolled search field by assigning its DOM value on a URL change. Acceptance exercises that behavior; the compiler fallback keeps the component uncompiled.

## Cold launch with the packaged app server

Headless Chromium 159.0.8154.112 and Bun 1.5.0 ran with software rendering on Linux x86_64 6.18.37, AMD Ryzen 5 7600X. Samples used the LG C3 app viewport of **1920 × 1080**, DPR 1, reduced motion, the same Discovery and Weather fixtures and the same selected Nord original (Pexels 28350221). Each sample navigated from a fresh Chromium process and disposable profile; host file caches were left as-is. Rotation of arm order balances first, middle and last positions. The HTTPS proxy serves deterministic media RPC and forwards real wallpaper requests to the bundled server. Each sample presses Enter and verifies the YouTube Favorite's native-launch request reached a fixture bridge.

| Navigation origin to event, ms, median / p95 | Baseline (n=21) | Compiler only (n=21) | Integrated (n=21) |
| -------------------------------------------- | --------------: | -------------------: | ----------------: |
| First contentful paint                       |   332.0 / 436.0 |        328.0 / 452.0 |     300.0 / 324.0 |
| Favorite DOM focus                           |   225.8 / 276.1 |        225.0 / 299.9 |     222.2 / 255.4 |
| Usable Launcher, outline sampled in rAF      |   254.7 / 316.6 |        251.5 / 338.6 |     243.0 / 275.1 |
| First populated Discovery rail               |   272.3 / 365.9 |        269.4 / 376.7 |     267.5 / 330.8 |
| Local preview layer committed                |               — |                    — |     233.4 / 266.5 |
| First decoded full photo                     |   270.2 / 341.8 |        267.7 / 366.5 |     274.1 / 341.2 |

The photo decode probe starts an explicit `Image.decode()` on the first full layer's URL. The controls show the earlier 2240 × 1260 local encode of the same original. The integrated layer is exposed after the product has decoded the 1920 × 1080 WebP, so its metric also includes the UI's publication step. Launcher outline time is a browser sample, not presentation. The FCP distribution was faster in this integrated run; focus readiness medians differed by about half a frame. Rare launch outliers and variable TLS handshakes limit comparison of the tails. For RPC, Chrome reported two handshakes of at least 30 ms in each control arm and three in the integrated arm; the typical handshake was around 3–4 ms across the board. The isolated [#148 comparison](https://github.com/fveracoechea/homescreen/issues/148) measured later full-photo readiness under its network conditions with very similar Launcher medians. The fast local link in this integrated run cannot establish a general full-photo timing or a panel speedup.

In the integrated package, delayed, missing and corrupt selected photo responses left the matching local preview and clock available. The same Favorite could launch while the photo was pending or unavailable. Starting offline and reconnecting restored the selected photo. The last good photo stayed on screen when a preload crossed its rotation boundary; releasing the late response did not replace it. Leaving Home discarded the pending display update. No blank wallpaper layers were seen in the sampled recovery and rotation frames while Home was mounted. These are browser DOM/computed style observations.

## Cold launch with browser-side RPC fixtures

The normal-motion #143 protocol isolates foreground startup from the local TLS connection. The browser fulfills media calls and blocks remote artwork, including integrated wallpaper downloads. It samples both focus readiness and the populated rail in rAF.

| Navigation origin to event, ms, median / p95 | Baseline (n=21) | Compiler only (n=21) | Integrated (n=21) |
| -------------------------------------------- | --------------: | -------------------: | ----------------: |
| First contentful paint                       |   268.0 / 308.0 |        268.0 / 320.0 |     256.0 / 304.0 |
| Favorite DOM focus                           |   186.5 / 218.4 |        189.0 / 224.2 |     194.0 / 231.6 |
| Usable Launcher, focusable Favorite in rAF   |   208.6 / 241.5 |        209.9 / 249.7 |     213.8 / 255.4 |
| First usable Discovery rail in rAF           |   266.1 / 305.4 |        266.3 / 290.3 |     255.0 / 301.1 |

This independent fixture run also has earlier FCP, but Launcher medians differ in the opposite direction from the HTTPS runs, by about 5 ms versus baseline. Both differences are small against the spread. All arms passed 21/21 ready, 2/2 delayed (1,800 ms), and 2/2 HTTP 503 Weather and Discovery checks. On delayed launches Enter reached the bridge before either remote section was ready. The failure case correctly has no Discovery readiness timestamp.

## Populated screens

The default IPKs repeat the #143 input and content sequence under matching conditions: fresh browser processes and profiles, cache disabled, normal motion, deterministic RPC at the browser boundary, and no remote image transfer. For the integrated arm this leaves Home's local wallpaper preview. The separate HTTPS run above exercises real wallpaper transfer. Each interaction batch changes Trending to **This week**, visits Explore, moves Right / Left / Down / Up at each page count, and types `abc` with the same two 35 ms gaps. The synthetic Explore catalog has three 24-title pages and no external artwork. Page two, page three and search responses carry a 100 ms fixture delay. The search interval includes the product's existing coalescing delay. The append trigger-to-grid metric includes the fixture; the reply-to-grid metric starts when the harness begins delivering the response. Times to a DOM/rAF result also include driver work where the clock starts before dispatch.

| Normal-motion interaction, ms, median / p95 |      Baseline | Compiler only |    Integrated | n per arm |
| ------------------------------------------- | ------------: | ------------: | ------------: | --------: |
| Trending category click → updated rail      |  80.7 / 123.9 | 103.6 / 122.2 |  96.4 / 110.6 |         9 |
| Keydown → typed field sampled in rAF        |   11.6 / 14.1 |   10.6 / 17.1 |   11.1 / 15.8 |        27 |
| First search press → latest results         | 464.5 / 473.9 | 448.7 / 477.3 | 448.9 / 547.6 |         9 |
| Page 2 trigger → populated grid             | 119.1 / 150.8 | 119.2 / 148.4 | 119.1 / 119.4 |         9 |
| Page 3 trigger → populated grid             | 119.3 / 122.4 | 119.2 / 126.9 | 119.2 / 125.4 |         9 |
| Page 2 fixture reply → populated grid       |   10.3 / 17.0 |   11.6 / 35.9 |   12.1 / 12.6 |         9 |
| Page 3 fixture reply → populated grid       |     8.3 / 9.4 |   11.5 / 12.4 |   12.2 / 18.2 |         9 |
| 24 titles: keydown → first sampled ring     |    1.9 / 16.2 |    1.9 / 15.0 |     1.6 / 5.1 |        36 |
| 48 titles: keydown → first sampled ring     |    2.1 / 16.0 |     2.1 / 7.8 |     1.8 / 6.3 |        36 |
| 72 titles: keydown → first sampled ring     |     2.6 / 5.0 |     2.5 / 5.5 |     1.9 / 6.0 |        36 |
| 24 titles: keydown → last scroll event      |     1.8 / 2.4 |    1.8 / 14.9 |     1.4 / 2.2 |        18 |
| 48 titles: keydown → last scroll event      |    2.0 / 16.8 |     2.0 / 5.4 |     1.4 / 2.0 |        18 |
| 72 titles: keydown → last scroll event      |     2.4 / 3.1 |     2.4 / 3.0 |    1.5 / 16.4 |        18 |

The first sampled focus frame had the new ring fully colored and the previous one cleared on all 108 normal-motion presses per arm. The scroll result is the last observed event during a 380 ms window, on vertical moves only; it is a settle proxy. The 72-title integrated tail took an extra frame in this sample, despite a lower median. The 16.4 ms scroll sample was also the only integrated move with a frame gap over 25 ms. Frame gaps over 25 ms had median and p95 zero at each grid size in all arms.

All 48 reduced-motion presses per arm also showed the full ring immediately. At 24, 48 and 72 titles the respective reduced-motion ring timings (median / p95 ms; 16 presses per size) were `1.9 / 15.9`, `2.0 / 5.4` and `2.6 / 15.3` on baseline; `1.9 / 16.0`, `2.1 / 5.4` and `2.5 / 5.3` with compiler only; and `1.7 / 5.4`, `1.7 / 6.6` and `1.9 / 5.9` integrated.

The category median is about one frame later than baseline but earlier than compiler-only; the baseline's high end overlaps both. Search medians are within one frame, but the integrated p95 is its one 547.6 ms sample. Its three field samples were 15.4, 13.9 and 11.1 ms, so the slow result was not slow typing. The other eight integrated search runs completed in 447.9–450.7 ms. Page three's reply-to-grid median is 3.9 ms above baseline and 0.7 ms above compiler-only. End-to-end append medians stayed within 0.2 ms. The isolated #145 comparison was effectively unchanged and #146 also saw a noisy search tail. These figures support keeping the measured interaction changes but do not establish lower tail latency.

Four follow-up runs per arm recorded phases around RPC. Each category change still made one Discovery request. Category click-to-result medians were 75.4 / 76.2 / 90.5 ms (baseline / compiler / integrated), with click-to-request medians of 47.6 / 44.0 / 54.5 ms. This clock starts before the browser driver dispatches the click, so it does not identify the source of the extra time before the request. The integrated measurements overlap the controls, including the separate #146 category comparison, which did not show a slowdown. Search medians were 464.8 / 448.1 / 448.8 ms; the time from the last driver press to the request was about 251 ms in all arms, and reply-to-result medians were 22.4 / 10.3 / 11.2 ms. The slow search did not recur in this small follow-up; its cause remains undetermined.

### Chromium presentation and main-thread work

Separate normal-motion traces join capture-phase keydown and the first focus rAF to Chromium's `AnimationFrame::Presentation`. Each cell is median / p95 in ms for 16 presses per arm and grid size. Event durations are summed inside each press's trace interval.

| Titles / event                 |    Baseline | Compiler only |  Integrated |
| ------------------------------ | ----------: | ------------: | ----------: |
| 24: keydown → presentation     | 10.3 / 26.3 |   10.6 / 21.8 |  9.6 / 24.3 |
| 48: keydown → presentation     | 10.4 / 12.4 |   10.7 / 12.8 |  9.5 / 12.8 |
| 72: keydown → presentation     | 12.5 / 29.2 |   11.5 / 27.0 | 11.3 / 27.9 |
| 24: scripting (`FunctionCall`) |   3.1 / 4.1 |     3.2 / 4.2 |   2.6 / 3.3 |
| 48: scripting (`FunctionCall`) |   3.5 / 4.3 |     3.4 / 3.9 |   2.4 / 3.0 |
| 72: scripting (`FunctionCall`) |   3.9 / 5.3 |     3.8 / 4.4 |   2.7 / 4.1 |
| 24: style (`UpdateLayoutTree`) |   0.9 / 1.2 |     1.0 / 1.1 |   0.8 / 1.1 |
| 48: style (`UpdateLayoutTree`) |   0.9 / 1.3 |     0.9 / 1.3 |   0.7 / 1.1 |
| 72: style (`UpdateLayoutTree`) |   1.1 / 1.5 |     1.0 / 1.2 |   1.0 / 1.3 |
| 24: Paint                      |   0.8 / 1.0 |     0.8 / 1.1 |   0.8 / 1.0 |
| 48: Paint                      |   0.9 / 1.3 |     1.0 / 1.3 |   1.0 / 1.2 |
| 72: Paint                      |   1.3 / 2.4 |     1.2 / 2.0 |   1.2 / 1.7 |

All presses matched a presentation event. No `Layout` duration or `DroppedFrame` event was recorded in these intervals in any arm. Outside the traces, the normal-motion rAF check saw one gap greater than 25 ms each in compiler-only and integrated, and none in baseline. The integrated scripting reduction agrees with #144's isolated scope-scan measurement. Presentation median changes are small and tails mixed; a panel frame-delivery improvement is unverified. #144 already narrowed its optimization after the broader rail change hurt held-Home presentation.

### React diagnostics

Five runs per arm use the React production profiling renderer and function counters inserted after the compiler transform. A function attempt can occur without committing. Render duration comes from the root `<Profiler>`'s `actualDuration`; commit duration is the renderer's `Commit` span, which omits zero-length spans. None of these are frame times.

Trending attempted 13 `PosterCard` renders per run in all arms. Search attempted 96 in both controls and 24 integrated. The shell attempted two renders on a category change and six on search in both controls, and zero in both phases integrated. Each direction batch had no recorded React render or commit in all arms.

| Append phase: attempts per run | Baseline | Compiler only | Integrated |
| ------------------------------ | -------: | ------------: | ---------: |
| Page 2 pending: existing cards |       72 |            72 |          0 |
| Page 2 arrival: existing cards |       24 |            24 |          0 |
| Page 2 arrival: new cards      |       24 |            24 |         24 |
| Page 3 pending: existing cards |      144 |           144 |          0 |
| Page 3 arrival: existing cards |       48 |            48 |          0 |
| Page 3 arrival: new cards      |       24 |            24 |         24 |

| React phase: median / p95 ms (n spans) |       Baseline |  Compiler only |     Integrated |
| -------------------------------------- | -------------: | -------------: | -------------: |
| Category render                        | 1.6 / 2.4 (20) | 0.7 / 1.8 (20) | 0.6 / 1.8 (20) |
| Category commit                        | 0.3 / 0.6 (19) | 0.2 / 0.5 (19) | 0.2 / 0.6 (15) |
| Search render                          | 0.4 / 2.5 (65) | 0.2 / 2.7 (65) | 0.1 / 2.5 (65) |
| Search commit                          | 0.1 / 2.1 (53) | 0.1 / 2.1 (40) | 0.1 / 2.1 (32) |
| Page 2 pending render                  | 2.1 / 3.2 (20) | 0.4 / 1.6 (20) | 0.1 / 1.5 (20) |
| Page 2 pending commit                  | 0.4 / 0.5 (15) | 0.2 / 0.5 (13) |  0.1 / 0.2 (8) |
| Page 2 arrival render                  |  3.9 / 4.6 (5) |  3.1 / 3.8 (5) |  3.2 / 3.8 (5) |
| Page 2 arrival commit                  |  0.7 / 0.8 (5) |  0.5 / 0.6 (5) |  0.5 / 0.5 (5) |
| Page 3 pending render                  | 2.3 / 3.5 (20) | 0.8 / 2.1 (20) | 0.1 / 0.8 (20) |
| Page 3 pending commit                  | 0.4 / 0.6 (17) | 0.1 / 0.3 (13) |  0.1 / 0.2 (6) |
| Page 3 arrival render                  |  4.1 / 4.3 (5) |  3.8 / 3.9 (5) |  2.7 / 3.4 (5) |
| Page 3 arrival commit                  |  0.8 / 0.8 (5) |  0.5 / 0.6 (5) |  0.5 / 0.6 (5) |

## Behavior and quality

The production Explore scenario passed on the unpacked IPK with a loopback media fixture. It held, failed and retried pages two and three; verified request order `1, 2, 2, 3, 3`; checked loaded poster order, tile geometry and focus while placeholders were present; and restored the URL, loaded pages, focused poster and scroll on Back from both Movie and TV show details. It also exercised held arrows, release, reduced-motion focus, pointer handoff and native input caret navigation. A second production scenario observed cancellation of four held searches, checked that newer results survived release of the old request, exercised Reset, filter changes and Back, and verified that a Favorite reordered in the editor appeared on Home and launched through the fixture host. The reduced-motion file-entry scenario also sent a rapid Right/Right/Left/Left/Right/Right burst, verified the final Settings URL, content, focus and scroll, returned Home and reloaded Explore.

`bun --no-env-file run quality` passed at the integrated revision: 530 Bun tests and 45 isolated browser cases. The Horizon desktop layout coverage includes 1920, 2560 and 3840 widths. Only 1920 × 1080 was used in the performance runs.

Retain the integrated changes. #143's compiler renders cost less in the separate profiling runs and the packaged startup and script constraints held. #144's narrower Explore scan reduces measured scripting. #145 removes existing-poster work and preserves movement during an append; #146 reduces shell work and restores the field on History changes. #148 delivers the large installation savings and keeps Launcher use independent of full-photo readiness, at the measured cold transfer cost. The observed category and search variation does not isolate another change to narrow or drop. Device timing remains outside this browser acceptance.

## Reproduction

Run the [comparison harness](../../packages/tooling/src/testing/fixtures/performance/reproduce.sh) from the repository root.
Use Bun 1.5.0 and explicitly select Chromium 159.0.8154.112 in the locked development shell.

```sh
H=packages/tooling/src/testing/fixtures/performance
export BUN_CHROME_PATH=/path/to/chromium-159.0.8154.112/bin/chromium
nix develop --no-update-lock-file --command env BUN_CHROME_PATH="$BUN_CHROME_PATH" \
  bash "$H/reproduce.sh" integrated /tmp/homescreen-integrated-repeat
```

The driver archives all three revisions, builds their packages, and creates and trusts an isolated HTTPS certificate.
It samples 21 reduced-motion HTTPS launches, nine normal-motion interactions, four reduced-motion interactions and four presentation traces per arm.
It also repeats 21 normal-motion launches, two delayed normal-motion launches and two failed reduced-motion launches per default-package arm.
One diagnostic profiling build per arm is sampled five times.
The default-origin runs replace network responses with fixtures or block them.
The HTTPS fixture uses loopback ports 31481 and 31482.
The checked-in harness covers the core comparisons; the original follow-up diagnostics and production traces are summarized above.

For the older-browser smoke, use Playwright 1.14.1's [archived Chromium Linux build `907428`](https://cdn.playwright.dev/dbazure/download/playwright/builds/chromium/907428/chromium-linux.zip).
The archive SHA-256 is `b2c07e742f59f5eb364d943c6a2810b960282c0721f1ba16cf68c65c87874a0c`.
On NixOS the downloaded binary was pointed at the host's glibc loader and library paths.
It ran with the same sandbox checks and private browser session, with no certificate bypass.

```sh
ENTRY=usr/palm/applications/com.homescreen.launcher/index.html
BUN_CHROME_PATH=/path/to/chromium-94/chrome \
  bun --no-env-file "$H/workload.ts" compare fail reduce 1 /tmp/chrome94-file.json \
    "/tmp/homescreen-integrated-repeat/integrated/$ENTRY"
```

## Refreshed webOS 0.2.4 candidate

The comparisons above stay frozen at `0829175`, `552e361` and `9f94056`. The launch candidate is `45e1b5d`, which integrated [#150](https://github.com/fveracoechea/homescreen/pull/150) including Explore layout and release filtering, media detail changes and the 0.2.4 version. Its IPK and app server were built from ticket merge `8572dc0`; the ticket and integration revision have identical product sources.

The extra `bun run verify` gate caught five parameter-style findings in the existing paginated Results helpers. `3f28f6c` gives those three components named props types or parameters and leaves the calls and runtime behavior intact. The paired timings use `8572dc0`, with the final lint-clean package rechecked separately.

| Default production bytes | Frozen integrated | Refreshed at `8572dc0` | Lint-clean `3f28f6c` |
| ------------------------ | ----------------: | ---------------------: | -------------------: |
| IPK                      |           276,554 |                277,398 |              277,400 |
| Unpacked TV app          |           842,158 |                844,979 |              844,986 |
| Entry script, raw        |           787,494 |                789,117 |              789,124 |
| Entry script, gzip 9     |           247,372 |                248,015 |              248,017 |

Among the unpacked TV app files, only `main.js` differs from the timed 0.2.4 build, by seven raw bytes and two gzip bytes. The final entry has 14,127 gzip bytes of headroom. The refreshed Vite output showed compiler activity, including a successful transform for Explore `Controls`, and the unpacked package contains 99 numeric compiler-cache calls.

Both arms of the paired comparison use production IPKs at 1920 × 1080. The default-origin runs use fresh profiles, normal motion and the same browser-side media fixtures as the original interaction protocol. There are 12 fresh launches per arm, with the previous and refreshed integration alternating order.

| Navigation origin to event, ms, median / p95 | Frozen integrated `9f94056` | Refreshed integration `8572dc0` |
| -------------------------------------------- | --------------------------: | ------------------------------: |
| First contentful paint                       |               258.0 / 272.0 |                   250.0 / 268.0 |
| Favorite DOM focus                           |               191.4 / 203.8 |                   187.4 / 198.6 |
| Usable Launcher, focusable Favorite in rAF   |               212.4 / 226.5 |                   206.8 / 221.2 |
| First usable Discovery rail in rAF           |               262.6 / 272.5 |                   260.1 / 271.4 |

The repeated interaction workload covers the changed title-card geometry and search controls. Each arm passed all 72 ring checks; later pages still populated in about 119 ms. The category click median increased by 5.9 ms, within the overlapping results. These small samples do not establish a meaningful launch or Explore slowdown.

| Interaction, ms, median / p95           | Frozen integrated | Refreshed integration | n per arm |
| --------------------------------------- | ----------------: | --------------------: | --------: |
| Category click → updated rail           |       75.4 / 86.6 |           81.3 / 92.6 |         6 |
| Keydown → typed field sampled in rAF    |       11.0 / 19.5 |           11.1 / 16.5 |        18 |
| First search press → latest results     |     449.1 / 465.1 |         448.8 / 449.1 |         6 |
| Page 2 trigger → populated grid         |     119.0 / 119.2 |         118.9 / 119.2 |         6 |
| Page 3 trigger → populated grid         |     119.0 / 119.2 |         119.0 / 119.5 |         6 |
| 24 titles: keydown → first sampled ring |        1.5 / 14.1 |             1.6 / 5.5 |        24 |
| 48 titles: keydown → first sampled ring |         1.6 / 5.9 |             1.6 / 5.2 |        24 |
| 72 titles: keydown → first sampled ring |        2.0 / 14.9 |             1.6 / 4.2 |        24 |
| 72 titles: keydown → last scroll event  |        1.5 / 16.5 |             1.3 / 1.6 |        12 |

The paired presentation traces matched every sampled input (12 per size and arm), with zero `DroppedFrame` events. At 24, 48 and 72 titles the previous-to-refreshed median / p95 ms were `10.3 / 12.6 → 10.8 / 24.3`, `10.7 / 13.1 → 10.9 / 22.6`, and `11.3 / 14.2 → 11.7 / 22.0`. The refreshed p95s are maxima from one browser batch. Most slow presses in that batch reached their first focus rAF late, while the 22.0 ms presentation sample at 72 titles showed its ring in 1.8 ms. At 72 titles the median renderer `FunctionCall` duration remained close (2.9 → 2.8 ms). These tails warrant caution about presentation; neither the browser trace nor the uninstrumented interaction samples isolate repeatable slower D-pad handling after the layout change.

Both integrated packages still launched the Favorite before delayed media became ready (2/2 per arm) and with media returning 503 (2/2 per arm). The 0.2.4 HTTPS package passed the wallpaper warm-cache, offline, delayed, corrupt, missing, rotation and route-exit scenarios. Rebuilding at `3f28f6c` passed the actual HTTPS local-entry launch and confirmed the same completed wallpaper payloads: 254,094 selected bytes and 546,758 preload bytes.

On `3f28f6c`, `bun run quality` passed **534 tests and 45 browser cases**, and `bun run verify` passed. The package scenarios rechecked content-height Explore tiles, page retry, pointer and remote navigation, Movie and TV show Back restoration, cancellation of stale searches and updated Favorites. #150's Clear search removed only the query, preserved Rating sort and returned focus to the input. The quality gate covers the server's released-only catalog cases. Chromium 94.0.4595.0 repeated rapid screen reversal, Favorite launch with media unavailable and Explore deep-link reload against the final IPK's fixed file entry; only `main.js` was requested.

The [comparison harness](../../packages/tooling/src/testing/fixtures/performance/reproduce.sh) also reproduces the core refreshed pair.
It packages `9f94056` and `8572dc0`, then runs the launch, interaction, failure and presentation workloads on both.

```sh
H=packages/tooling/src/testing/fixtures/performance
nix develop --no-update-lock-file --command env BUN_CHROME_PATH="$BUN_CHROME_PATH" \
  bash "$H/reproduce.sh" refreshed /tmp/homescreen-refreshed-repeat
```

## Review-fixed webOS 0.2.4 candidate

The post-review product revision is `ef3b85af7fa01aea5b3558631fddb872015ac7b6`, based on integration `710e8d2`.
Its packaged `appinfo.json` has `appCategory: ["home"]`.
The production archive SHA-256 is `0665fbe65ab4a2156fa715b63a6f48c4f7a94449129f1c0d3b368a90315bb315`.
The entry script SHA-256 is `c2ef798c7c5e8edb07cc0cb5ac35ea6e2475084cba703be3e983d4a537f23f49`.

| Default production artifact |   Bytes |
| --------------------------- | ------: |
| IPK                         | 278,234 |
| Unpacked TV app             | 847,341 |
| Entry JavaScript, raw       | 791,159 |
| Entry JavaScript, gzip 9    | 248,611 |
| Bundled full wallpapers     |       0 |

The entry is 13,533 gzip bytes under the 256 KiB cap.
The package contains one Chrome 94 classic IIFE, five inline previews and 99 numeric React compiler-cache calls.
The compiler logger reported 103 successful transforms, including the shell, Home wallpaper, Explore controls, result grid and pagination hook.
The Vite preview also emitted compiler runtime calls for the shell and Launcher hook.
Chromium 94.0.4595.0 opened the production `file:` entry, launched a Favorite through the fixture bridge while media failed, handled rapid tab reversals and reloaded an Explore deep link through the same filename.
Only `main.js` was requested as a script.

Chromium 159.0.8154.112 ran the production Explore scenario from the extracted `file:` entry with a loopback media fixture.
It passed page hold, failure and retry, verified `1, 2, 2, 3, 3` request order, and restored loaded pages, scroll and poster focus on Back from Movie and TV show details.
The scenario also exercised filter changes, stale search cancellation and restoring another search with the same title count.
The scroll-triggered append after that last Back exposed a detached observer target in the previous IPK and passed after the observer began tracking the current result pages.

A separate test-origin rebuild used the packaged app server through locally trusted HTTPS.
It completed the 254,094-byte selected photo and the 546,758-byte next preload; the first full photo decoded at 283.7 ms in that single launch.
The test also held the selected image open and observed the next photo while that response was still pending.
The controlled-clock Home test checks the exact eight-second boundary and verifies the late response cannot overwrite the visible next photo.
The suite also checks that a saved legacy filename still excludes the previously picked photo.
`bun --no-env-file run quality` passed 536 tests and 45 browser cases, and `bun --no-env-file run verify` passed.
The archived comparisons above remain frozen; the final smoke checks do not establish new timing distributions, deployed-origin behavior or performance on the TV.

ImageMagick 7.1.2-36 is supplied by the locked development shell.
Regenerating from the five original JPEGs with Bun 1.5.0 produced byte-identical WebPs and reference files.

Run the candidate gate from the product revision with the harness path from the current checkout.
It builds default, HTTPS and HTTP fixture variants, verifies the package inventory and compiler, runs the browser scenarios, then runs both repository gates.
Python 3, the two Chromium executables and the locked development shell are required; fixture servers bind loopback ports 31481, 31482 and 39145.

```sh
H="$(pwd)/packages/tooling/src/testing/fixtures/performance"
export BUN_CHROME_PATH=/path/to/chromium-159.0.8154.112/bin/chromium
export CHROME94_PATH=/path/to/chromium-94/chrome
nix develop --no-update-lock-file --command env BUN_CHROME_PATH="$BUN_CHROME_PATH" \
  CHROME94_PATH="$CHROME94_PATH" bash "$H/reproduce.sh" candidate /tmp/homescreen-candidate-repeat
```
