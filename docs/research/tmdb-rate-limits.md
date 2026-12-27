# TMDB rate limits and server caching

**Start by measuring upstream failures and request volume. Add a small server cache if repeated reads account for meaningful traffic.**
Caching can reduce repeat reads across clients, but it is not a fix for the TV recovery bug.
TMDB docs checked on 2026-11-28. Homescreen source and local probe at `f50df81`.

## What TMDB documents

TMDB retired its 40 requests per 10 seconds limit on December 16, 2019.
It now describes an anti-scraping limit "somewhere in the 40 requests per second range," says it can change, and asks clients to respect `429`.
TMDB does not specify the exact threshold, counting window, or whether it counts by token, IP, or another key. [TMDB rate limiting][rate]

## What Homescreen sends

| App read                         | TMDB HTTP requests per app request                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog or non-trailer discovery | One list request. [Catalog][catalog] · [Discovery][discovery]                                                                                         |
| Trailer discovery                | One list request plus up to 20 per-title video requests, in batches of four. [Discovery][discovery]                                                   |
| Movie or TV details              | Five parallel requests: details, credits (aggregate credits for TV), videos, watch providers, and a certification source. [Movies][film] · [TV][show] |

The four-request trailer limit applies to one discovery request. It does not cap total server traffic or requests per second. [Discovery][discovery]
The home highlight also reads the next title's details once the current title has loaded. [Highlight][highlight]
The server has no result cache and sends `Cache-Control: no-store`. TV queries treat results as fresh for two minutes per client. [Server policy][server-policy] · [Response headers][hono] · [TV queries][queries]

## What a 503 means here

Better Fetch uses `throw: true`, `retry: 0`, and a five-second timeout.
The Hono error handler turns uncaught failures into a generic `503`. Certification reads catch failures and return `null` instead. [TMDB client][client] · [Error handler][hono] · [Movies][film] · [TV][show]

In a local Bun probe, a stubbed TMDB `429` with `Retry-After: 12` on the catalog read gave one upstream attempt and an app `503`.
The app sent `Cache-Control: no-store` and did not forward `Retry-After`.
The next catalog request made a new upstream call and returned `200`.
A stubbed `429` on movie release dates returned `200` with `certification: null`.

These are local results with stubbed responses. This research did not measure live request rates or observe a live TMDB `429`.
Trailer batches, highlight prefetch, and overlapping clients can add traffic. They do not establish a rate-limit incident.
An app `503` alone cannot distinguish throttling from authentication failure, timeout, or invalid upstream data. [Error handler][hono] · [Existing failure tests][tests]

The running `homescreen.service` returned repeated `503`s for `/media/tv/326247` and `/media/tv/244447` while other titles returned `200`.
Direct probes returned `200` for both titles and isolated a schema mismatch: TMDB sent `null` for `last_episode_to_air.production_code`.
The journal also showed repeated successful reads for the same title IDs, so caching could reduce traffic even though it would not fix this incident.

## Recommendation

1. Record upstream endpoint names, status or failure class, `Retry-After` when present, and peak requests per second.
   Keep tokens and response bodies out of logs.
   On confirmed `429`s, honor `Retry-After` when present.
   If a `429` has no `Retry-After`, use bounded backoff with jitter.
   Do not immediately retry each failed child request. [TMDB rate limiting][rate] · [RFC 6585 §4][http-429]
2. If traffic shows repeated reads, start with a bounded in-memory cache per server process.
   Cache successful, validated TMDB data for a few minutes and share one in-flight request per key.
   Start with homepage feeds and per-title videos.
   Trailer discovery and detail reads can reuse the same per-title video result.
   Key by endpoint and normalized upstream parameters, including title ID, language, and region where applicable.
   Keep app responses `no-store` and do not cache errors, including `429`.
   A cache reduces repeat reads, not bursts of distinct misses. [Discovery][discovery] · [Movies][film] · [TV][show] · [RFC 6585 §4][http-429]
3. Test `append_to_response` separately to reduce HTTP requests on detail misses.
   TMDB documents up to 20 same-title subrequests on movie or TV details.
   It does not batch videos across a trailer list or document how appended calls count toward throttling.
   Validate the appended fields and preserve the optional certification behavior before replacing the separate reads. [Append to response][append] · [Movie details][movie-api] · [TV details][tv-api] · [Current contracts][contracts]

TMDB's [API terms][terms] prohibit retaining cached data for more than six months and require a purge on termination.
The direct terms page returned `403`; the search-indexed text of TMDB's own page supplied that wording.

[rate]: https://developer.themoviedb.org/docs/rate-limiting
[append]: https://developer.themoviedb.org/docs/append-to-response
[movie-api]: https://developer.themoviedb.org/reference/movie-details
[tv-api]: https://developer.themoviedb.org/reference/tv-series-details
[terms]: https://www.themoviedb.org/api-terms-of-use
[http-429]: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
[catalog]: ../../apps/server/src/modules/media-catalog/main.ts#L61-L81
[discovery]: ../../apps/server/src/modules/media-catalog/discovery.ts#L15-L111
[film]: ../../apps/server/src/modules/media-catalog/main.ts#L83-L107
[show]: ../../apps/server/src/modules/media-catalog/main.ts#L27-L51
[client]: ../../apps/server/src/modules/tmdb/main.ts#L5-L13
[hono]: ../../apps/server/src/main.ts#L19-L25
[server-policy]: ../../LLMS.md#media-contracts-and-assets
[highlight]: ../../apps/tv/src/modules/discovery/ui/home.tsx#L103-L125
[queries]: ../../apps/tv/src/modules/media-catalog/main.ts#L44-L113
[tests]: ../../apps/server/src/main.test.ts#L373-L399
[contracts]: ../../packages/contracts/src/tmdb/schemas.ts#L16-L74
