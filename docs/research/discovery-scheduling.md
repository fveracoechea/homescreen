# Discovery scheduling decision (#105)

**Keep four-title Trailer batches with in-flight Movie and TV show video sharing.**
Rolling finishes uneven rails sooner, but can send all 20 video calls before learning that the rail must fail.
The delayed-429 budget allows eight.
Keep TMDB uncapped as measured in [#104](tmdb-read-limit.md).

## Comparison

The `discovery-v2` fixture runs Media RPC in-process and controls TMDB responses at the fetch boundary.
It preserves the #100 workloads and adds a delayed 429 while distinct Movie and TV show details load.
Every arm used the same fixture, 20 fresh RPC Layers per workload, Bun 1.5.0 and Effect 4.2.2 on Linux x64.
The warm overlap phase repeats the same workload immediately in each Layer.
Reported p95 is nearest rank, with successful and failed replies measured separately.
First renderable means the first successful rail RPC in a cohort.

The list responds immediately with 20 titles.
Default reads take 100 ms; skew delays titles 1, 5, 9, 13 and 17.
Staggered distinct starts two skewed rails 150 ms apart and a distinct Movie detail at 300 ms.
Both detail overlap fixtures add Movie and TV show detail reads at 40 and 60 ms; only the normal overlap reuses the first Movie video's key.

- **Baseline** `80c2119`: batches, no sharing.
- **Sharing** `7e79881`: batches, in-flight sharing only.
- **Rolling** `7e79881` with only the production scheduler diff from `65d1940`: same sharing and no service-wide cap.
- **Integration** `9537e72`: current batches and sharing, including the #107 provider cooldown.

Peak starts counts the busiest sliding 1,000 ms of any cohort, including list and detail sends.
The late-429 gate counts every video send through the first 429, including the rejected call.
The two distinct detail video calls in the overlap case are useful work; subtract them when counting sends attributable to the failed rail.
These are local comparison budgets.
The fixture injects a 429 at 950 ms and cannot estimate throttling on live TMDB.

Each cell lists **baseline / sharing / rolling / integration** in that order.
Latency is in milliseconds; **F** denotes failure p95.
A dash means no reply of that kind.

| Workload              | Rail p95                                    | Detail p95                    | First renderable rail p95             | Peak starts/s (budget)     | Peak active       |
| --------------------- | ------------------------------------------- | ----------------------------- | ------------------------------------- | -------------------------- | ----------------- |
| Single uniform        | 511.4 / 509.7 / 509.0 / 512.1               | —                             | 511.4 / 509.7 / 509.0 / 512.1         | 21 / 21 / 21 / 21 (21)     | 4 / 4 / 4 / 4     |
| Single skew 1,000 ms  | 5,012.5 / 5,011.1 / 2,207.4 / 5,012.0       | —                             | 5,012.5 / 5,011.1 / 2,207.4 / 5,012.0 | 5 / 5 / 14 / 5 (21)        | 4 / 4 / 4 / 4     |
| Single skew 1,800 ms  | 8,003.8 F / 8,004.5 F / 3,805.9 / 8,004.2 F | —                             | — / — / 3,805.9 / —                   | 5 / 5 / 14 / 5 (21)        | 4 / 4 / 4 / 4     |
| Detail alone          | —                                           | 103.5 / 103.3 / 103.8 / 104.0 | —                                     | 5 / 5 / 5 / 5 (5)          | 5 / 5 / 5 / 5     |
| Staggered distinct    | 5,009.2 / 5,008.5 / 2,205.5 / 5,011.3       | 103.2 / 101.7 / 101.6 / 101.7 | 5,009.9 / 5,008.7 / 2,205.5 / 5,012.2 | 15 / 15 / **33** / 15 (32) | 7 / 7 / 13 / 7    |
| Detail overlap, cold  | 506.4 / 505.8 / 505.0 / 505.9               | 102.9 / 101.9 / 101.6 / 103.2 | 506.4 / 505.8 / 505.0 / 505.9         | 31 / 30 / 30 / 30 (31)     | 14 / 13 / 13 / 13 |
| Detail overlap, warm  | 506.0 / 505.1 / 505.9 / 505.8               | 101.5 / 101.5 / 101.4 / 101.6 | 506.0 / 505.1 / 505.9 / 505.8         | 31 / 30 / 30 / 30 (31)     | 14 / 13 / 13 / 13 |
| Delayed 429           | 954.3 F / 953.9 F / 953.7 F / 954.2 F       | —                             | —                                     | 5 / 5 / 21 / 5 (21)        | 4 / 4 / 4 / 4     |
| Delayed 429 + details | 954.0 F / 954.0 F / 951.9 F / 954.3 F       | 101.7 / 102.6 / 101.6 / 103.0 | —                                     | 15 / 15 / 31 / 15 (31)     | 14 / 14 / 14 / 14 |

In the 1,800 ms skew case, batches timed out on 20/20 rail RPCs (100%) and aborted 20 fetches per arm.
Rolling completed 20/20 with no aborts.
All other rail, detail and TMDB read timeout rates were 0% for workloads where those operations were called.
The benchmark reads server warning reasons for RPC timeouts and provider metrics for upstream timeouts, so the eight-second rail deadline is distinct from a five-second TMDB read timeout.

On the delayed 429, batches had sent four rail videos and rolling had sent 20, leaving three versus 19 non-rejected video reads unused per failed rail.
Including both overlapping detail video reads, the respective totals were six and 22 against the same limit of eight.
Across 20 cohorts each arm received 20 upstream 429s in each of these two workloads, and all other workloads received none.
Rolling also exceeded the staggered budget of 32 starts/s, both on `7e79881` and on `9537e72` with the same scheduler diff.
Compared with sharing alone, rolling cut skewed rail p95 by 56%; detail p95 moved between 1.0 ms faster and 0.5 ms slower.
The baseline, sharing and integration arms passed all nine traffic gates; rolling failed staggered distinct and both delayed-429 gates.

In both normal overlap phases, baseline made 620 requests and had 20 duplicate videos.
Each sharing arm made 600 requests with zero duplicates.
The immediate replay saved the same number as the cold run because sharing has zero success TTL.

## Retry-After control

The comparison fixture sends no `Retry-After`, so it measures the scheduler independently of #107.
In a separate control, each Layer received a delayed 429 and then a distinct Movie detail request.
Over 20 cohorts per arm, adding `Retry-After: 12` left the failed rail's video sends unchanged (four for batches, 20 for rolling, one upstream 429 in each case).
With #107 the immediate detail made zero upstream calls and returned `MediaUnavailable` for both schedulers.
Without a valid header, or on sharing-only `7e79881` before #107, the detail made five calls and succeeded.
Cooldown can reject later work; it cannot recover the excess sends before the first 429.

## Verification

The focused RPC suite passed 32 tests.
It covers the four-title schedule, recommendation order, latest official Trailer selection, omission of missing Trailers, the list-inclusive eight-second deadline, cancellation and fresh attempts after failure.
The delayed-429 assertion passed on batches and failed on rolling (expected 4 video starts, observed 20).
The same-key overlap checks and loopback disconnect tests exercise in-flight sharing.
The #107 virtual RPC checks verify the 12-second cooldown does not extend the eight-second rail deadline and a legitimate later read succeeds.

Chromium 159.0.8154.58 rendered the production TV web bundle on loopback with the real Media RPC Layer and controlled TMDB replies:

- Movie video responses finished `2, 3, 4, 1`; Discovery rendered `1, 3, 4, …, 20` in recommendation order with the first card in the viewport.
  Movie 2 had no official Trailer and was omitted.
- With five 1,800 ms reads, the loading rail disappeared after 8,005 ms, rendered no partial cards and aborted the remaining video request for Movie 17.
- While the first Trailer batch was pending, navigating from Trending to Movie 42 and TV show 43 rendered the corresponding detail headings in 124 and 130 ms respectively and aborted video requests 1–4 in each run.
  These are browser scenario timings, separate from the RPC p95 values.
- The #100 browser timing replay measured first visible Trailer p95 of 797.6 ms uniform and 5,293.4 ms skewed, with ten fresh navigations and zero failures in each workload.

`bun run quality` passed 506 tests and the Chromium suite.

The capped rolling combination, live providers and physical webOS were not checked.
The browser probe did not cover a second simultaneous observer or the full Query recovery interval; those are separate from the deadline and detail navigation checks here.

## Replay

From the review checkout, create detached worktrees and copy the same `discovery-v2` benchmark into each.
Apply only the rolling implementation diff in the experimental arm.

```sh
root=$(mktemp -d /tmp/opencode/discovery-105.XXXXXX)
git worktree add --detach "$root/baseline" 80c2119
git worktree add --detach "$root/sharing" 7e79881
git worktree add --detach "$root/rolling" 7e79881
git worktree add --detach "$root/integration" 9537e72
git diff 65d1940^ 65d1940 -- apps/server/src/modules/media-catalog/discovery-read.ts |
  git -C "$root/rolling" apply
for arm in baseline sharing rolling integration; do
  cp apps/server/src/benchmarks/discovery.ts apps/server/src/benchmarks/discovery-upstream.ts \
    "$root/$arm/apps/server/src/benchmarks/"
  (
    cd "$root/$arm"
    bun install --frozen-lockfile
    bun --no-env-file apps/server/src/benchmarks/discovery.ts 20 > "$root/$arm.jsonl"
  )
done
```

If the local prototype ref is unavailable, the equivalent scheduler change is a single `Effect.forEach(items, addTrailer, { concurrency: 4 })` followed by filtering out missing Trailers before decoding the rail. Keep the same deadline and sharing configuration.

To reproduce the decisive result quickly, run the benchmark with `1 delayed-429` and inspect `.cold.withinTrafficBudget` and `.cold.upstream.maxVideoStartsAtFirst429`. For the production behavior checks:

```sh
bun run test apps/server/src/main.discovery-rails-rpc.test.ts \
  apps/server/src/main.video-reuse-rpc.test.ts apps/server/src/main.tmdb-metrics-rpc.test.ts
BUN_CHROME_PATH=/path/to/chromium bun run quality
```
