# Synthetic companion status in the desktop preview

HomeControl adds a read-only consumer to the existing companion settings screen.
The ordinary app remains unconfigured and sends no network requests.
It has no credential form, persistence, discovery, polling, actions, or helper controls.
Only the isolated browser fixture supplies ephemeral synthetic configuration.
This work does not complete #1, #5, #6, #7, #11, #12, or #14.

## Interface and lifetime

`HomeControl.createScope(queryClient, configuration)` uses the bootstrap QueryClient and validates configuration before any request.
Configuration requires `mode: "synthetic"`, an exact HTTPS origin on `127.0.0.1`, and the companion's bearer credential format.
Optional total and body deadlines cannot exceed five seconds and two seconds respectively.
The defaults are 1500 milliseconds total and 500 milliseconds for the body.
Unknown configuration keys are rejected.
No production configuration or transport override is supported.

`App` accepts the optional scope only from its caller.
The standard bootstrap does not supply one.
The scope owns the HTTP read, Query options, cache identity, cancellation, and route prefetch.
Its numeric cache identity contains no origin or credential.
Creating another scope on the same client cancels and removes the previous scope, including invalid replacement attempts.
The fixture disposes its scope when it ends.
Callers must replace the App scope together with their configuration and dispose the final scope.

Both real Router callbacks call the same prefetch operation.
A location subscription covers initial entry and synchronous or search-only omissions.
App reads document visibility through Preact's public `useSyncExternalStore` hook with a stable subscription and pure boolean snapshot.
Repeated visibility notifications with the same snapshot do not initiate reads.
One named lifecycle effect invokes imperative feature prefetch for route and snapshot changes, never during render.
The public hook-only import from `preact/compat` is the approved exception; rendering, Query, and routing remain native Preact.
Query owns pending, response, and error state; there is no complex local state machine requiring a reducer.
Product routes remain eager and do not suspend.
The existing test-only suspended router characterizes `onLoadStart`; eager product navigation does not prove that callback fires.
Query deduplicates pending reads and retains successful data for 30 seconds before another route or visibility return can refresh it.
Visible rendered observers also own reads, so a departing observer cannot leave an arriving screen with a cancelled stale prefetch.
Hidden and failed observers stay disabled; ambient Query focus/reconnect refetches are disabled in favor of the explicit lifecycle owner.
Leaving settings, hiding the document, or unmounting cancels pending Query reads.
Returning while data is fresh sends no request.
Returning while data is stale refreshes it.
Failures remain visible until explicit refresh; search changes and visibility returns do not retry a failed read.
Neither Better Fetch nor Query performs automatic retries.

## Browser boundary

The browser imports only the companion's pure `home-status/schemas.ts` contract.
It does not import the companion implementation, configuration, credentials, or server runtime.
Better Fetch `createSchema` and `createFetch` infer HTTP request and response types from those Zod schemas.
The client permits only the known GET route, primary key, empty query, and optional AbortSignal.
Runtime validation rejects hidden headers, schema, output, retry, and transport options.
The configured client alone sets Authorization.
Fetch omits ambient credentials, referrers, redirects, and browser HTTP caching.

The transport uses standard AbortController listeners rather than `AbortSignal.any` or host CA-fetch options.
Independent request timers bound headers and bodies.
The reader counts decompressed bytes, including error responses, before Better Fetch parses JSON.
Success bodies are limited to 16384 bytes; error bodies are limited to 4096 bytes.
Cancellation reaches both the native request and the stream reader.
Errors disclose neither wire bodies nor validation details.
Authentication denial has a separate fixed message.
Zod jitless configuration evaluates before the shared object schemas.
Configuration and request options require plain enumerable data properties.
Non-enumerable, symbol, accessor, and inherited transport overrides are rejected rather than forwarded or silently accepted.

## Settings presentation

Settings shows loading, available, unavailable, rejected, error, and explicit refresh feedback.
The refresh Button keeps its name and becomes natively disabled while the read is pending.
Local navigation remains usable during stalled reads.
Status text identifies a configured synthetic entity response, never physical helper activity or action confirmation.

The visual treatment deliberately reuses the shell rather than introducing a theme.
Its palette remains white `#ffffff`, slate `#0f172a`, muted text `#475569`, borders `#cbd5e1`, and focus blue `#1d4ed8`.
System text, left alignment, one content column, and the existing focus-visible Button preserve the measured desktop baseline.
Text, not color or animation, distinguishes every status.
No new dashboard, fonts, icons, or decorative cards are included.

## Evidence and remaining gates

Direct tests exercise the real client and Query implementation with only the external fetch wire replaced.
App tests mount the real native Query provider, fixed-file location provider, and router.
Run `bun run test src/modules/home-control src/App.test.tsx` for these isolated checks.
The browser suite discovers `tools/testing/fixtures/home-control.ts` and `home-control-wire.ts` through the parent shell's registered scenario contract.
Each fixture has one registered scenario and one direct beside-test.
The first exercises the real Companion; the second owns the independent external HTTPS fault matrix.
Both remain in normal quality, browser discovery, and targeted mutation commands.
Their `.scenarios.ts` companions contain only browser assertions and interactions, not host setup or wire behavior.
They remain in strict type, lint, format, and real-browser checks without duplicate fixture registration.
Direct host tests additionally distinguish HTTPS headers, exact bodies, malformed replies, compressed sizes, authentication observations, and listener cleanup.
Run `nix develop --no-update-lock-file --command bun run test:browser` for the full desktop composition.
Run `nix develop --no-update-lock-file --command bun run quality` for the same CI entry point.

The status scenario starts the actual Companion entry and Access/TLS pipeline with a synthetic loopback upstream.
Authorization triggers a real file-origin CORS preflight.
Wrong credentials and denied origins produce no upstream requests.
The scenario checks fresh and stale cache returns, search navigation, pending refresh, rapid navigation, real browser tab hiding, and scope replacement.
Its classic-script page has a CSP without unsafe-eval; schema construction and successful reads produce no CSP violations.
The separate HTTPS wire scenario checks malformed JSON/output, non-2xx replies, exact and decompressed oversized bodies, stalled headers/bodies, external cancellation, and concurrent deadlines.
It rejects an untrusted CA and an offline endpoint without a TLS bypass.
Only that external wire is synthetic; no internal client, Query result, or companion module is replaced.

Each browser case gets an isolated process, profile, HOME, and disposable CA trust.
The generic parent runner owns hard deadlines, failure diagnostics, process-group cleanup, and deletion of private trust material.
Status screenshots remain in its per-scenario evidence directory, outside Git.
The standard production bundle contains neither the fixture entry nor its ephemeral credentials.
Browser evidence and Bun-executed mutation evidence are separate.
Exact executed commands, source identities, outcomes, artifacts, and any suppressions belong in the PR evidence.
No configured browser acceptance follows from the direct wire tests alone.

Actual C3 engines, packaged origins, opaque-origin security, launch, physical Back, installation, deployment, and native feasibility remain unproved.
No real Home Assistant entity, feed, action, TV, credential store, or production endpoint is used.
