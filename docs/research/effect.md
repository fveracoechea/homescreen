# Homescreen Effect optimization plan

**Measure upstream traffic first, share duplicate video reads where they occur, then change trailer scheduling.**
Probes at `123b826` used Bun 1.5 and Effect 4.2.2. Sources match the [catalog](../../package.json): Effect 4.2.2 and TanStack Query 5.108.9.

## First three changes

1. Instrument [TMDB reads](../../apps/server/src/modules/tmdb/read.ts) before status details disappear at the [RPC boundary](../../apps/server/src/modules/media-rpc/redact.ts).
   Use [Effect metrics](https://unpkg.com/effect@4.2.2/src/Metric.ts) for duration, starts, in-flight requests and outcomes by operation, including 429s, timeouts and interruptions.
   Count overlapping video keys in memory; exclude IDs, URLs, tokens and bodies from labels and logs.
   Capture baseline rail and detail p95 for one client and overlapping clients.
2. [Share video reads](#share-identical-reads-before-limiting-unrelated-ones) if the baseline shows repeated work.
   Skip the cache if it saves few calls.
3. [Refill trailer slots](#refill-trailer-slots-as-reads-finish) under the same workload.
   Keep the change only if rail p95 improves without more throttling or worse detail p95.
   Review peak starts per second against [TMDB's variable limits](https://developer.themoviedb.org/docs/rate-limiting).

## Refill trailer slots as reads finish

[Discovery](../../apps/server/src/modules/media-catalog/discovery-read.ts#L59-L71) processes up to 20 titles in groups of four under one eight-second deadline. Try one `Effect.forEach(items, addTrailer, { concurrency: 4 })`, then filter missing trailers. Effect [refills workers and writes results by input index](https://unpkg.com/effect@4.2.2/src/internal/effect.ts#L5278-L5416).

Synthetic `TestClock` probe: current `discoveryRead` with an immediate popular list of 20 and fake `movieVideos` versus the rolling scheduler alone. Both used concurrency four and an eight-second timeout. IDs 1, 5, 9, 13 and 17 took the indicated delay; others took 100 ms.

| Slow read |  Current batches |  Rolling |
| --------: | ---------------: | -------: |
|    100 ms |           500 ms |   500 ms |
|  1,000 ms |         5,000 ms | 2,200 ms |
|  1,800 ms | 8,000 ms timeout | 3,800 ms |

All runs peaked at four; successful runs returned IDs in order. These are virtual scheduling times, not end-to-end latency.

In a separate scheduler probe, title 1 failed with a simulated 429 after 950 ms and the other reads took 100 ms.
The batches had started four reads by the time the failure arrived; rolling concurrency had started all 20.
Cancellation cannot recover calls already sent.

Extend the [rail fixture](../../apps/server/src/main.discovery-rails-rpc.test.ts#L161-L204): hold title 1, finish 2–4 and verify 5 starts before releasing 1. Check peak concurrency, output order and deadline cancellation. Compare p95 rail latency, peak starts per second, 429s and requests started before a late failure: refilling can spend more TMDB calls on a rail that ultimately fails.

## Give unread HTTP bodies a deterministic lifetime

Keep the [server graph](../../apps/server/src/main.ts#L6-L30) long-lived: [`Layer.launch`](https://unpkg.com/effect@4.2.2/src/Layer.ts#L4044-L4045) already scopes it. The narrower question is [TMDB](../../apps/server/src/modules/tmdb/read.ts#L17-L29) and [Open-Meteo](../../apps/server/src/modules/open-meteo/make.ts#L34-L45). [`filterStatusOk`](https://unpkg.com/effect@4.2.2/src/http/HttpClientResponse.ts#L338-L348) rejects before JSON consumption. Unscoped responses have [registry cleanup and interruptible body readers](https://unpkg.com/effect@4.2.2/src/http/HttpClient.ts#L3523-L3608), so this is not evidence of a leak.

Serve a 503 with a slowly streaming body from a local Bun upstream. Compare time to disconnect and open sockets against [`HttpClient.withScope`](https://unpkg.com/effect@4.2.2/src/http/HttpClient.ts#L3126-L3166) with `Effect.scoped` around **each send through decode**. Include stalled 200s, caller cancellation and successful connection reuse. Keep the extra scope only if earlier cleanup justifies its cost.

## Share identical reads before limiting unrelated ones

[Trailer](../../apps/server/src/modules/tmdb/discovery-reads.ts#L45-L46) and [detail](../../apps/server/src/modules/tmdb/make.ts#L47-L92) reads request the same English videos. Count overlapping keys first. If common, try separate bounded movie and TV show `Cache.makeWith` instances in `Tmdb.make`, keyed by ID. Start with zero TTL to share only in-flight work; compare a short success TTL with zero on failure, following [Weather](../../apps/server/src/modules/weather/make.ts#L37-L41). [Cache lookup and waiter cleanup](https://unpkg.com/effect@4.2.2/src/Cache.ts#L662-L748) suggest two checks: cancelling one waiter leaves the other running; cancelling both stops the fetch. Track calls saved, retained entries and stale results.

A separate `Cache.makeWith` probe used capacity 100, 60-second success TTL and zero failure TTL. Two same-key callers shared a `Deferred`; interrupting the first left the second successful with one lookup. Two sequential failures on another key ran twice. Repeat with real HTTP cancellation and the proposed zero success TTL.

Each detail fans out to five reads. If distinct requests still saturate TMDB, trial one [`Semaphore`](https://unpkg.com/effect@4.2.2/src/Semaphore.ts#L75-L106) per `Tmdb` service around actual reads, inside the five-second timeout so queueing counts. Compare queue time, 429s and detail p95 during simultaneous rail loads. A concurrency cap can delay details and does not enforce requests per second.

## Preserve failure precedence under concurrency

Keep [`Effect.result` on related reads](../../apps/server/src/modules/tmdb/make.ts#L47-L94). [Result and option](https://unpkg.com/effect@4.2.2/src/Effect.ts#L3870-L3954) capture typed failures. This lets a primary 404 win over an earlier credits failure, at the cost of waiting for the primary. Reverse completion order in the [Film fixture](../../apps/server/src/main.film-rpc.test.ts#L75-L112): expect `MediaNotFound` for primary 404, `MediaUnavailable` for primary success plus failed credits, and success if only certification fails. Keep [defect redaction](../../apps/server/src/modules/media-rpc/redact.ts) at RPC ingress; [defects](https://unpkg.com/effect@4.2.2/src/Effect.ts#L6090-L6135) should not become optional data.

## Trace TV cancellation before changing recovery

[Movie queries](../../apps/tv/src/modules/movie/query-options/main.ts#L24-L39) pass Query’s signal into the [shared runtime](../../apps/tv/src/runtime.ts), but [detailValue](../../apps/tv/src/modules/media-api/detail-error.ts) maps an interruption-only exit to `MediaUnavailable`. [Query cancellation](https://unpkg.com/@tanstack/query-core@5.108.9/src/query.ts#L638-L658) can revert state when the last observer leaves; [Effect’s runner](https://unpkg.com/effect@4.2.2/src/internal/effect.ts#L5878-L5901) interrupts on abort. The mapping alone does not prove a visible error.

Navigate away during a delayed detail read. Observe Query state, the HTTP abort and [upstream cancellation](../../apps/server/src/main.film-rpc.test.ts#L144-L179). Check that a second observer keeps the read alive and cancellation alone never starts [30-second recovery](../../apps/tv/src/lib/query-policy.ts). Keep recovery in Query per [ADR-0010](../adr/0010-share-effect-rpc-media-contracts.md); adding transport retries would multiply attempts during outages.

## Extend Effect to tooling

Start with [browser process supervision](../../packages/tooling/src/testing/process.ts), where mutable flags coordinate readiness, timers and cleanup.
Add the catalog Effect dependency to [tooling](../../packages/tooling/package.json).
Keep `Bun.spawn` and give the process group one [scoped finalizer](https://unpkg.com/effect@4.2.2/src/Effect.ts) with `Effect.acquireRelease`.
Test startup timeout, execution timeout, early exit and caller interruption against real child processes.
Require distinct timeout phases, captured output and no surviving process group.

Migrate the 13 tooling files importing Zod by boundary, starting with [browser result validation](../../packages/tooling/src/testing/browser.ts#L71-L83).
Compare accepted and rejected fixtures with [Effect Schema](https://unpkg.com/effect@4.2.2/src/Schema.ts) and require identical generated media and weather schemas before removing Zod.
Evaluate [Effect CLI](https://unpkg.com/effect@4.2.2/src/cli/index.ts) at the [command entry](../../packages/tooling/src/command.ts) only if it simplifies argument handling and preserves exit codes.
Run `bun run quality` for each implementation change per [CODE_STYLE](../../CODE_STYLE.md#verification).
