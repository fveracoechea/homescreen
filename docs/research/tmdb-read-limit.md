# TMDB read limit experiment (#104)

**Keep TMDB uncapped for #105.**
A semaphore reduced peak active reads, but the staggered workload already fit the traffic budget.
Under synchronized load the caps increased both detail and Trailer rail latency, while every variant still started 52 calls in one second.
The fixture's delayed 429 was unchanged.

## Distinct misses

Each arm used 20 cold cohorts, Bun 1.5.0 and Effect 4.2.2 on Linux x64, with in-process Media RPC and a controlled fake TMDB fetch.
The staggered case replays #100/#103: two rails 150 ms apart, a distinct Movie detail at 300 ms, and five 1,000 ms videos per rail.
The synchronized case starts both rails together, adds a distinct Movie and TV show detail at 40 ms, and uses uniform 100 ms upstream title reads.
There were zero duplicate video reads.

Latency is nearest-rank p95 in milliseconds.
Queue p95 is the upper bound of the histogram bucket for **admitted reads**; max is the observed admission wait.
A dash means no semaphore.
Peak starts counts the busiest sliding 1,000 ms in any cohort.
Timeouts count TMDB reads / rail RPCs / detail RPCs separately.

| Workload     | Cap | Queue p95 bound / max (ms) | Peak active | Peak starts/s | Rail p95 (ms) | Detail p95 (ms) |  Timeouts | 429s |
| ------------ | --: | -------------------------: | ----------: | ------------: | ------------: | --------------: | --------: | ---: |
| Staggered    |   — |                          — |           7 |            17 |       5,023.7 |           105.6 | 0 / 0 / 0 |    0 |
| Staggered    |   6 |                 ≤1 / 104.3 |           6 |            15 |       5,025.3 |           208.0 | 0 / 0 / 0 |    0 |
| Staggered    |   8 |                   ≤1 / 1.9 |           7 |            15 |       5,028.2 |           108.0 | 0 / 0 / 0 |    0 |
| Staggered    |  12 |                   ≤1 / 1.9 |           7 |            15 |       5,026.9 |           110.0 | 0 / 0 / 0 |    0 |
| Synchronized |   — |                          — |          18 |            52 |         512.5 |           104.4 | 0 / 0 / 0 |    0 |
| Synchronized |   6 |               ≤300 / 208.7 |           6 |            52 |         916.3 |           269.5 | 0 / 0 / 0 |    0 |
| Synchronized |   8 |               ≤200 / 206.7 |           8 |            52 |         714.6 |           269.7 | 0 / 0 / 0 |    0 |
| Synchronized |  12 |                ≤75 / 102.8 |          12 |            52 |         615.3 |           168.9 | 0 / 0 / 0 |    0 |

All four arms completed every reply.
Total starts per arm were 940 staggered and 1,040 synchronized.
The staggered arms fit #100's 32 starts/s comparison budget; applying the same threshold to the stronger stress case, every arm exceeded it.
The cap of six made the slowest individual staggered queue wait visible in detail p95 even though most reads waited less than 1 ms.

## Controls and cancellation

- **Delayed 429 (20 cohorts per arm):** every arm saw 20 expected 429s, four video starts before the first 429, peak four active and five starts/s.
  Rail failure p95 was 957.9–961.5 ms; no timeouts.
  This fixture injects a 429 at a fixed delay and cannot measure how TMDB would throttle under load.
- **Eight-second rail deadline (three cohorts per arm):** uncapped and cap six both had three rail timeouts, zero TMDB read timeouts or 429s, and three aborted calls.
  Rail failure p95 was 8,017.1 and 8,016.6 ms respectively.
  Both peaked at four active and five starts/s.
- **Overlapping detail (20 cold plus 20 immediate replays per arm):** uncapped versus cap six had 600 starts per phase, zero duplicate video reads, zero timeouts and zero 429s.
  The cap changed peak active from 13 to six, while peak starts/s remained 30.
  Cold rail p95 went from 511.8 to 651.9 ms and detail p95 from 105.2 to 246.7 ms.
- **RPC tests with a cap of one:** a cancelled queued read never reached the loopback upstream, aborting the active read disconnected its streaming body, and both interruption and invalid JSON released capacity for the next read.
  With a virtual clock, four seconds in the queue left one second for upstream work.
  Moving the timeout after admission made the test fail at the rail's eight-second deadline.

## Replay for #105

Apply the [candidate patch](tmdb-read-limit.patch) to integration `b2eef55452c05afc35584b3882d163c2c70bfc1e`.
It restores the exact benchmark and cap used for these measurements.
Its final benchmark argument sets the per-Layer cap; `0` disables it.
Video lookups acquire a permit on a cache miss, hold it from HTTP send through decode, and include admission in the five-second budget.
See [#105](discovery-scheduling.md) for the comparison of the rolling scheduler against the uncapped sharing baseline.

```sh
git worktree add --detach ../homescreen-tmdb-read-limit b2eef55452c05afc35584b3882d163c2c70bfc1e
git -C ../homescreen-tmdb-read-limit apply --unidiff-zero "$PWD/docs/research/tmdb-read-limit.patch"
cd ../homescreen-tmdb-read-limit
bun install --frozen-lockfile
for limit in 0 6 8 12; do
  for scenario in staggered-distinct synchronized-distinct delayed-429; do
    bun --no-env-file apps/server/src/benchmarks/discovery.ts 20 "$scenario" "$limit"
  done
done
for limit in 0 6; do
  bun --no-env-file apps/server/src/benchmarks/discovery.ts 3 single-skew-1800 "$limit"
  bun --no-env-file apps/server/src/benchmarks/discovery.ts 20 detail-overlap "$limit"
done
```

The candidate passed `bun run quality` (509 tests and Chromium 159) with cap-enabled RPC tests and the default uncapped browser suite.
A cap-enabled browser overlap check, live TMDB, and physical webOS hardware were not checked.
