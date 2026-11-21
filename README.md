# homescreen

A fast personal dashboard for an LG webOS TV, initially targeting an LG C3.

Planned features:

- Favorite app shortcuts.
- Movie and TV recommendations from TMDB.
- Home Assistant actions and device status.
- Directional remote navigation and Magic Remote pointer support.

The selected stack is native Preact, TypeScript, preact-iso, and Preact Query, organized into deep modules and developed with TDD.
Bun owns development tooling; the TV does not run Bun.
See [issue #1](https://github.com/fveracoechea/homescreen/issues/1) for architecture, performance goals, and platform constraints.

## Status

The quality tooling, desktop preview, and isolated synthetic app server status flow are runnable.
The ordinary app remains unconfigured and sends no remote requests.
TV compatibility, packaging, deployment, production provisioning, and physical behavior remain unverified.
Automatic startup and physical Home-button interception require a separate on-TV helper.

## Development

Install Bun 1.4.4 on Linux x86_64.
Run these commands from the checkout root:

```sh
bun install --frozen-lockfile
bun run dev
bun run build
nix develop --no-update-lock-file --command bun run quality
```

`bun dev` runs the TV UI and movie server workspaces concurrently through Bun's `--parallel` and `--filter` flags.
The UI listens on `127.0.0.1:3001`; set `PORT` to select another port.
The movie server listens on `127.0.0.1:3002`; set `MEDIA_PORT` to select another port for both processes.
Reload to rebuild changes; there is no HMR.
Open `apps/tv/dist/index.html` after building, or append `?route=%2Fsettings` for settings.

The five Bun workspaces are `apps/tv`, `apps/server`, `packages/contracts`, `packages/tsconfig`, and `packages/tooling`.
Each owns its dependencies and local TypeScript configuration. The root has one lockfile and convenience commands.
Installs use Bun's isolated linker. Use `workspace:*` dependencies and explicit source exports for internal packages.
Repeated external versions live in the root `catalog`; workspaces reference them with `catalog:`.
Keep exact version pins there. This is version centralization, not a dependency upgrade.
Use `bun add --catalog <package>` to add a shared dependency from its owning workspace.
Use `bun pm ls` to inspect installed versions and `bun pm untrusted` to inspect blocked install scripts before granting trust.
Do not use `bun pm trust --all` as a routine installation step.
`bun run --filter @homescreen/tooling build` also builds from the repository root.
The root TypeScript solution supplies Preact JSX settings for root Bun commands.
TV configs repeat these runtime settings because Bun 1.4.4 does not apply package-exported presets during JSX transpilation.

`quality` runs version, format, lint, type, isolated test, build, and real-browser checks, as CI does.
Use `bun run test <test-path>` for a targeted test and `bun run coverage` for Bun-executed coverage.
Missing tools and empty test discovery fail rather than skip.
See [ADR-0001](docs/adr/0001-isolate-runtime-checks-under-bun.md) and [ADR-0004](docs/adr/0004-build-the-desktop-preview-for-fixed-file-loading.md) for the quality and browser decisions.

The Nix shell supplies Chromium, NSS tools, and OpenSSL, but not Bun.
Without Nix, provide Chromium, `certutil`, OpenSSL, D-Bus session tools, and `ps` on `PATH`.
Use `BUN_CHROME_PATH` to select the browser.
Browser tests use disposable profiles and trust stores, with security checks enabled.
Secret-free diagnostics remain outside Git in the printed `/tmp/opencode/homescreen-browser-*` directory.

### TMDB ownership

Read this section before changing TMDB generation, server execution, or feature cache policy.
[Issue #60](https://github.com/fveracoechea/homescreen/issues/60) is the approved implementation spec.
The earlier [schema architecture research](docs/research/tmdb-schema-architecture.md) preserves historical evidence, not current instructions.

- [Generation tooling](packages/tooling/src/media-api/generate.ts) owns the complete Orval-generated inventory under [MediaApi](apps/tv/src/modules/media-api/generated/).
  Pinned sources, provenance, evidenced corrections, and coverage ledgers live in [the tooling inputs](packages/tooling/src/media-api/pinned/).
  [The operation model](packages/tooling/src/media-api/operation-model.ts) applies corrections with original-value or hash assertions.
  Inventory and approved server projections share this correction implementation, including documented string syntax for `with_release_type`.
- [Server projection tooling](packages/tooling/src/media-api/live-contracts.ts) emits Zod request/response contracts and Better Fetch registrations into [shared catalog contracts](packages/contracts/src/media-catalog/generated/schemas.ts).
  It derives registrations from corrected operation metadata, without parsing generated TypeScript or generating HTTP functions.
  The complete generator also owns the [shared recommendation output](packages/contracts/src/media-recommendations/schemas.ts).
  These shared contracts remain pure; generation code never enters runtime modules.
- [Tmdb](apps/server/src/modules/tmdb/main.ts) owns server-side TMDB execution through its private schema-backed `$tmdb` client.
  Feature callers use `Tmdb.request` with generated templates and schema-derived inputs and parsed outputs.
  Each immutable settings identity owns a configured client within its credential and transport-policy scope, not a process-global singleton.
  Runtime guards reject unsupported templates and execution-policy overrides before transport.
  Tmdb reuses [bounded HTTP](apps/server/src/modules/http/main.ts); validation, authentication, and transport controls stay private.
- [MediaCatalog](apps/server/src/modules/media-catalog/main.ts) owns normalization, secret checks, and its bounded listener-local cache.
  [Recommendations](apps/server/src/modules/recommendations/main.ts) owns admission-sensitive availability, bearer-partitioned caching, cancellation, and generation retirement.
  Sharing execution does not combine these caches or change their policies.
  Browser feature Query policy stays with handwritten data sources; browser app-server calls retain Hono RPC and runtime validation.

Complete inventory emission is not execution permission.
Generated ledgers distinguish runnable registrations, quarantines, and emitted-deferred contracts.
Corrected movie credits are approved for server reads but remain quarantined for inventory execution pending a verified inventory consumer.
Unresolved operations and destructive GETs do not become executable through inventory generation.
Server execution uses only its approved registrations, independently of the broader synthetic MediaApi inventory.
Live public catalog reads do not authorize live account recommendations.
[Synthetic recommendation configuration](#cached-synthetic-recommendations) still requires numeric-loopback origins and `synthetic-` account identities.

[ADR-0008](docs/adr/0008-generate-schema-first-media-contracts.md) requires schema inference, evidenced corrections, source-faithful optional fields, and acceptance of unrelated response additions.
Response defaults never invent missing upstream data.
Inventory request defaults remain source-faithful; the server projection removes them because feature callers supply explicit policy.
[ADR-0005](docs/adr/0005-share-strict-status-schemas-over-bounded-http.md) preserves bounded transport and strict owned wire contracts.
[ADR-0009](docs/adr/0009-inject-msw-at-the-http-seam.md) keeps mock execution deterministic and fail-closed, without claiming live or physical-TV acceptance.

Use [media contract verification](#media-contract-verification) for generation and drift checks.
The existing check also compares overlapping inventory/server contracts after the explicit request-default projection.
Stale corrections fail instead of silently applying to changed inputs.
The [server ownership checker](packages/tooling/src/lint/boundaries.ts) rejects mixed-source registries and TMDB client construction outside Tmdb.
Its [ownership fixtures](packages/tooling/src/lint/boundaries.ownership.test.ts) exercise the real lint command.

### Media contract verification

Use the pinned shell and disable automatic environment-file loading.
No real credentials, upstream calls, or device access are needed.

```sh
nix develop --no-update-lock-file --command bun --no-env-file run media-api:generate
nix develop --no-update-lock-file --command bun --no-env-file run media-api:check
git status --short
nix develop --no-update-lock-file --command bun --no-env-file run media-api:retained-cost
nix develop --no-update-lock-file --command bun --no-env-file run quality
nix develop --no-update-lock-file --command bun --no-env-file run coverage
```

Start with a clean committed checkout; generation and checking must leave the full tracked status unchanged.
The command requires all 152 v3 and 21 real v4 identities and separately records the excluded v4 `POST /` placeholder.
Consult the generated inventory and check output for current runnable, quarantined, and emitted-deferred counts.
These classifications describe inventory registrations, not the server execution allowlist.
Generated authentication schemas do not provide login or provisioning.
`DELETE /4/{list_id}` remains source-faithful and quarantined; no destructive route is guessed.
Raw snapshots and provenance remain immutable; current classification lives in generated ledgers and the complete inventory.

`quality` runs the public `media-api:check` through `packages/tooling/src/media-api/generate.test.ts` within the isolated test suite.
The same suite compiles and executes actual generated consumers and runs configured lint probes.
CI invokes this same quality command; local success does not convert historical hosted failures into passes.
Coverage measures Bun-executed code only, not Chromium execution, generated/dependency assurance, or physical-TV acceptance.

The retained-cost command prints its external artifact directory; pass `--outdir /absolute/external/path` to retain it elsewhere.
Its report includes source commit/tree/status, Bun identity, build settings, byte sizes, hashes, and complete input lists.
Both production-mode IIFE variants expose the same observable schema consumer.
The active variant retains 19 public registrations; the full variant retains all 173 contracts as schemas, including quarantines and deferred contracts.
The full registry exists only in tooling-generated comparison inputs and grants no HTTP execution.
The command also builds and inspects the ordinary unconfigured app separately, with environment injection disabled.
Bundle bytes do not measure heap, CPU, network acceptance, or a C3 performance budget.

Measured source `6b40b7622f1d601b2183379eb14ffda684a43cff`, tree `56bee21f45a987ce24e3c6dc47c7fa2ff93b7317`, used Bun `1.4.4+38afee6c8`.
The command above produced these minified JavaScript results:

| Variant                          |   Bytes | Retained media-generated inputs | SHA-256                                                            |
| -------------------------------- | ------: | ------------------------------: | ------------------------------------------------------------------ |
| Active 19-contract consumer      | 104,597 |                              23 | `ba9fa04942602186bd1803adfc804889bbde2366418fc72a30264681facd47dd` |
| Full 173-contract consumer       | 262,922 |                             177 | `9c1be6d68bff0fb9738ede4090a24240d2ed1f75fec3380de13c8a50d7b3114b` |
| Ordinary app, separate reference | 205,610 |                               0 | `8d56764f35b58b123dc313b52ee3164ac229506da82e7ef6abb394b17cff0424` |

Full retention adds 158,325 bytes over the equivalent active consumer.
The input counts include four separate registration files, not additional operations.
The ordinary app has 79 total inputs, no media registry or MSW/tooling/server configuration, and only the authorized pure app server status schemas.
External `report.json` and metafiles contain complete input lists and hashes; reruns record their own source identity.

## Live movies in development

Run `bun dev` from the repository root with `TMDB_API_ACCESS_TOKEN` and `TMDB_API_KEY` in the ignored `.env` file.
The two workspace processes run in parallel; open the UI at `http://127.0.0.1:3001/`.
The UI proxies only movie reads to the separate loopback Hono API, so browser requests stay same-origin.
Use `PORT=3012 MEDIA_PORT=3013 bun dev` when the default ports are occupied.
The server workspace loads the repository-root `.env`, including when started directly with `bun --filter @homescreen/server dev`.
With neither credential configured, the same command serves the offline preview without TMDB requests.
Restart the command after changing credentials.
If the API is still starting or unavailable, the UI returns an unavailable message; reload after the API starts.

Trending, popular movies, and movie details use live public TMDB reads through Hono RPC.
Movie details include cast, official YouTube trailers, and US/GB/CA watch listings.
TV and categorized streaming/rental collections remain explicitly labeled offline previews.
The backend keeps a bounded two-minute cache and validates generated upstream contracts and owned browser responses.
Errors offer a retry rather than silently presenting snapshot data as live.

Both credentials stay on the server; the browser receives only public metadata and TMDB artwork URLs.
The build disables environment injection, and the development server never serves `.env` or arbitrary checkout files.
This local public-catalog mode does not expose household control or establish LAN/physical-TV readiness; see ADR-0006.

The catalog projection command regenerates the approved read contracts from the corrected pinned v3 source.
See [TMDB ownership](#tmdb-ownership) for the shared correction model and [media contract verification](#media-contract-verification) for checks.
The projection accepts nullable artwork and arbitrary provider-country keys without inventing response defaults.

## Mutation checks

Run explicit targets for changed Bun-executed logic or tests, as described in [ADR-0003](docs/adr/0003-run-targeted-mutations-in-isolated-bun-processes.md).

```sh
bun run mutate packages/contracts/src/home-status/schemas.ts
bun run mutate --since origin/main
```

Targets must be literal checkout-relative paths with direct beside-tests.
For test-only changes, select the owning unit without `--since`.
Report survivors, incomplete execution, and suppressions separately; only assertion failures count as killed mutants.
Mutation checks stay outside ordinary quality and CI.
Run `bun run test:mutation` when changing the mutation tool.

## Local authenticated app server

`apps/server/src/main.ts` declares and exports the native Hono application.
`apps/server/src/bootstrap.ts` starts its explicit bounded TLS listener on Bun.
Its ingress, authentication, bounded HTTP and synthetic status capabilities live under `apps/server/src/modules/`.
Each module exposes a named object through `main.ts`.
Browser and server share pure schemas through `@homescreen/contracts`; server implementation never enters the browser.
This implements local health, status, cached synthetic recommendations and one configured synthetic action, not all of #12 or production connectivity.
Packaging, deployment and physical TV validation remain separate work.

Start with `bun --no-env-file run app-server:start` in the pinned development environment.
Supply private JSON through `APP_SERVER_CONFIG`, not a command argument, committed file or `.env`.
The strict root object requires `host` and permits only optional `recommendations` and `action` subsections.
The `Config` capability under `apps/server/src/modules/config/` validates the entire configuration, including `host`:

- `hostname` must be `127.0.0.1`; `port` is explicit, with zero reserved for ephemeral local tests.
- `tls` contains explicit PEM `key` and `cert` strings; clients must verify the certificate against their approved trust.
- `credentials` contains 1 to 16 unique device IDs and SHA-256 digests, never plaintext bearer secrets.
- `origins` explicitly admits exact origins, including `"null"` only when configured.
  A missing Origin is permitted but still requires authentication.
- `entities.primary` names only an explicit `sensor.synthetic_*` entity.
- `upstream` supplies the synthetic origin, token, optional CA and bounded `totalMs`/`bodyMs`.
  HTTPS verifies trust; numeric loopback HTTP is for fixtures only.
- `ingressMs` and `socketMs` bound ingress and connection lifetime.
  The existing connection, encrypted-input, header and decompressed-upstream-body limits also remain active.

Invalid configuration fails before listening with a fixed diagnostic.
Ordinary status-only startup requires no TMDB secrets.
The optional `--tmdb` flag validates **both** server-only TMDB keys through the existing T3 Env boundary.
It does not activate a recommendation route or contact TMDB.
The ordinary browser app remains unconfigured and independent of this process.

The fixed read interface is:

| Request               | Authenticated response                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET /health`         | `{"availability":"available","version":1}`                                                                  |
| `GET /status/primary` | The existing strict `statusOutput`, either an available synthetic state or `{"availability":"unavailable"}` |

`version` is the health wire-protocol version, not a release identifier or upstream readiness claim.
Health performs no upstream read and reveals no configuration.
Both routes require `Authorization: Bearer <device-id>.<secret>` and return `Cache-Control: no-store`.
Queries, bodies, unknown routes and methods are denied.
Narrow CORS preflight is unauthenticated admission metadata, never permission to read.
No wildcard credentialed CORS, discovery, generic mutation or credential-management route exists.

The host API is `startServer(Config.parse({ host }))`, which returns `server.url`, `server.port`, `server.stop()` and `replaceCredentials(input)`.
In-process callers use the native `app.request(path, options, bindings)` or `app.fetch(request, bindings)` with their own `createBindings(Config.parse(input))`.
Each bindings object owns its runtime settings, credentials and recommendation generations.
HomeStatus and Actions expose imported operations; immutable runtime settings own their private reusable upstream transports.
MediaCatalog exposes imported reads, with a private bounded cache per media listener's immutable settings.
Tmdb owns its configured TMDB client; household upstreams and owned wire contracts keep separate registrations.
Request signals and action submission state remain local to each call.
The browser uses Hono RPC with bounded transport and shared runtime response validation, not a second fetch schema.
Installation and `typecheck` build the public RPC declarations; `bun --no-env-file run server:types` rebuilds them explicitly.
The `@homescreen/server/rpc` export is type-only and contains the inferred chained route type, with no browser import of server implementation.
SIGINT and SIGTERM stop the command and remove only its owned private sockets.
Hono logs methods, paths, statuses and duration, without query values, headers, bodies or configuration.
The implementation keeps private per-connection TLS endpoints behind the bounded ingress tunnel; it adds no unprotected Bun listener.
Writable `/tmp/opencode` storage is required.

Provisioning and approved service addressing/trust remain owner decisions for #15.
No TV secret is generated, persisted or delivered by this command.
The host must deliver a random per-device secret separately and retain only its digest in configuration.
Host-owned `replaceCredentials` validates the complete replacement atomically; an invalid replacement preserves current credentials.
Removed credentials fail future admissions, but revocation does not cancel already authenticated reads.
The credential list must remain nonempty; stop the process to revoke every device.
Configuration and private sockets exclude other OS accounts, not malicious code under the same account.
Do not expose this loopback-only synthetic service to a LAN or deploy it as production.

Run local deterministic startup and desktop TLS fixtures separately from in-process tests:

```sh
nix develop --no-update-lock-file --command bun --no-env-file test --isolate apps/server/src/main.test.ts
nix develop --no-update-lock-file --command bun --no-env-file test --isolate apps/server/src/bootstrap.socket.test.ts apps/server/src/bootstrap.startup.test.ts
```

These checks create disposable TLS material, ephemeral credentials and local synthetic upstreams.
They never require real `.env`, TMDB, HA or device calls.
The existing browser suite separately verifies fixed-file delivery, launcher independence and synthetic status lifecycle.
See ADR-0001, ADR-0005 and ADR-0006 for runtime sharing and security decisions.

### Cached synthetic recommendations

The optional recommendation read extends the status-only configuration described above.
The strict root accepts the optional `recommendations` subsection alongside `host` and optional `action`.
Without that subsection, `GET /recommendations/movies` returns `{"availability":"unavailable"}` without upstream work or TMDB secrets.
This route uses the same authentication, origin admission, no-store headers and ingress limits as health/status.
It accepts no query, body, account selection, upstream address or authorization override.

The server-owned subsection contains:

- `origin`: an exact numeric-loopback HTTP/HTTPS origin for deterministic local fixtures only.
- `accountId`: a string beginning with `synthetic-`, never a numeric v3 account identity.
- `credentials`: explicit `TMDB_API_ACCESS_TOKEN` and `TMDB_API_KEY` strings, validated through the preserved server-only T3 Env/Zod entry.
- Optional `ttlMs` (default 1,000; maximum 60,000), `capacity` (default 2; maximum 8), `totalMs` (default 500; maximum 2,000), `bodyMs` (default 200; maximum 1,000), `maxBytes` (default 16,384; maximum 65,536), and verified-TLS `ca`.

Only the fixed v4 account movie-recommendation operation executes, with page 1 and language `en-US`.
The real Better Fetch 1.3.3 client validates the accepted public generated contract through Zod 4.6.7.
It uses the existing bounded server transport, external cancellation, decompressed-byte limits, verified TLS, redirect/proxy denial and zero retries.
Success is `{"availability":"available","data":...}`; optional generated fields remain optional, and unsupported nulls remain invalid.
Failures return only `{"availability":"unavailable"}` and are never cached as success.
The pure owned wire contracts live in `apps/server/src/modules/recommendations/schemas.ts`.

Each configuration instance owns a bounded TTL cache partitioned by a digest of the admitted device bearer.
Configuration replacement clears old data, aborts owned work and rejects obsolete completions.
Successful host credential replacement also synchronously retires the recommendation generation, including when the same bearer is later restored.
Invalid credential replacement preserves the current generation.
This stronger recommendation rule does not change already-admitted health/status behavior.
No credential, account, address, upstream payload or detailed exception appears in unavailable output.

Start the same command with explicit synthetic `APP_SERVER_CONFIG` JSON containing that subsection.
No real configuration, environment file or production upstream is needed.
The existing optional `--tmdb` flag separately validates both environment keys; it does not provision them or enable real traffic.
The deterministic CLI fixture supplies synthetic keys/configuration and disposable verified TLS automatically:

```sh
nix develop --no-update-lock-file --command bun --no-env-file test --isolate apps/server/src/modules/recommendations/main.socket.test.ts
nix develop --no-update-lock-file --command bun --no-env-file test --isolate apps/server/src/modules/recommendations
nix develop --no-update-lock-file --command bun --no-env-file run quality
bun --no-env-file run mutate --since 6ae3292e1a2aa966c14bbd1292906f1610afdc2f apps/server/src/modules/recommendations/main.ts apps/server/src/modules/recommendations/config.ts apps/server/src/modules/recommendations/schemas.ts
```

The socket suite proves real authenticated server/cache behavior separately from Hono handler checks.
The pure-contract consumer test invokes the actual compiler and executes Better Fetch against a local HTTP fixture.
It rejects invalid route/input/output assumptions and validates malformed data at runtime.
Existing full browser checks remain separate evidence for ordinary no-network startup, launcher/navigation independence and fixed-file behavior.
This completes only the bounded recommendation-read subset of #12.
The bounded synthetic action below is separate; remaining provisioning/refresh acceptance, #13/#14 UI integration and phase 4 packaging/deployment remain open.
No real TMDB/HA requests, token persistence, device provisioning or writes are authorized here.

### One configured synthetic action

ADR-0006 explicitly amends the former read-only preparation policy for one local synthetic action.
It grants no household entity, action or parameter authority.
The ordinary browser remains unconfigured; this adds no HomeControl UI or automatic action execution.

`POST /actions/synthetic-press` accepts no body or query.
It requires the same per-device bearer authentication and separate origin admission as reads, including missing or explicitly allowed `null` origins.
Only this path opts into POST; reads retain GET-only defaults.
Preflight requires an admitted Origin, exactly `POST`, and exactly the `Authorization` requested header.
Unknown paths return 404, wrong methods 405, forbidden origins 403, invalid credentials 401, and bodies 413, before upstream execution.
These denials return fixed diagnostics with no-store headers.

The optional server-owned `action` configuration has this synthetic shape:

```json
{
  "origin": "http://127.0.0.1:12345",
  "token": "synthetic-action-upstream-secret",
  "entity": "input_button.synthetic_primary"
}
```

This example authorizes no household action and must point only to an owned deterministic local fixture.
There is no default destination or token; omitting the subsection performs no upstream action.
The origin must be exact numeric-loopback HTTP/HTTPS, without a path, credentials or query.
The entity is a fixed literal, not a selector; tokens must be synthetic, 32 to 128 characters.
Optional `totalMs` defaults to 500 (maximum 2,000), `bodyMs` to 200 (maximum 1,000), and `ca` supplies verified local TLS trust.
Invalid configuration stops startup before listening, without disclosing its values.
No TMDB keys are required for action/status-only startup.

The sole upstream operation is `POST /api/services/input_button/press` with exactly `{"entity_id":"input_button.synthetic_primary"}`.
The strict synthetic upstream acceptance receipt is an empty JSON array, not an entity-state observation.
Server-owned Better Fetch 1.3.3/Zod 4.6.7 contracts validate the request and receipt; browser types derive from the Hono routes.
Caller entity, parameter, URL, command and service expansion is rejected, not forwarded.
The transport retains verified TLS, total/body deadlines, cancellation and a 512-byte decompressed success/error limit.
It disables automatic retries, redirect following and environment-proxy forwarding.

Authenticated execution returns a strict outcome with no upstream payload or diagnostic:

| Response                      | Meaning                                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `{"outcome":"accepted"}`      | A valid upstream acceptance receipt arrived; no physical state is confirmed.                         |
| `{"outcome":"not_submitted"}` | Configuration is absent, or validation, revocation or cancellation prevented the submission attempt. |
| `{"outcome":"unknown"}`       | A submission attempt began, but failed, timed out, disconnected or returned an invalid receipt.      |

The submission boundary is the guarded handoff to the bounded transport, immediately before its synchronous request construction and fetch call.
An unknown result may include work the upstream already accepted, or an attempt that never reached it.
Cancellation and disconnect stop waiting and cancel network work; they do not undo submitted work.
Do not retry an unknown result automatically or describe it as rollback or success.
Each admitted request has at most one upstream submission attempt; separate client requests can each submit once.
There is no distributed exactly-once guarantee or duplicate-submit UI here; #14 still owns that UI.

Atomic host credential rotation preserves the existing invalid-replacement behavior and recommendation-generation retirement.
The action rechecks current authentication and cancellation at the submission boundary.
Revocation prevents future submissions, but cannot undo submitted work or invalidate a genuine acceptance receipt for that work.
Already-admitted status reads retain their historical behavior.
Stop the process to revoke all devices and cancel connections; restart requires explicit configuration again.
Address selection, trust delivery and credential provisioning remain owner-controlled, with no persistence or discovery added.
Private sockets do not isolate hostile code under the same OS account, and loopback support is not LAN deployment readiness.

Start with explicit synthetic JSON in `APP_SERVER_CONFIG` using `bun --no-env-file run app-server:start`.
Use SIGINT or SIGTERM to stop and remove owned private sockets.
The following owned fixtures perform the complete start/action/stop cycle with ephemeral credentials and TLS, without environment files or real upstreams:

```sh
nix develop --no-update-lock-file --command bun --no-env-file run test apps/server/src/main.actions.test.ts apps/server/src/bootstrap.socket.test.ts apps/server/src/modules/actions
```

The socket suite separately proves the actual CLI and verified TLS action path, denied requests with zero writes, rotation and disconnect cancellation.
The pure-contract consumer compiles and executes real strict-route clients, rejects invalid ingress/output, and rejects extra upstream parameters at runtime before HTTP.
Better Fetch's generic upstream options can accept extra object properties at compile time; strict Zod validation remains the runtime authority.
This slice does not complete #1/#12/#13/#14, physical action approval, native Preact Query integration, refresh/reconnect acceptance or phase 4.

## Synthetic status configuration

Run `bun --no-env-file run app-server:start` with private JSON configuration in `APP_SERVER_CONFIG` and writable `/tmp/opencode` storage.
The native Hono app and its TLS bootstrap are the only app-server entry points, including for status browser fixtures.
Its configuration requires the `host` subsection; recommendation and action configuration remain optional.
The former `COMPANION_CONFIG` variable and `companion/` source tree are retired; no fallback reads them.
The loopback-only service requires explicit TLS material, credential digests, origins, a synthetic entity, and synthetic upstream configuration.
Never put real configuration in shell commands, Git, logs, or artifacts.
No production provisioning or deployment command exists.
Run `bun --no-env-file run test apps/server/src/` for host checks; TLS fixtures require OpenSSL.

## Architectural decisions

- [ADR-0001: Runtime isolation and Bun quality checks](docs/adr/0001-isolate-runtime-checks-under-bun.md)
- [ADR-0002: Oxlint with a narrow ESLint fallback](docs/adr/0002-use-oxlint-with-a-narrow-eslint-fallback.md)
- [ADR-0003: Targeted mutation checks](docs/adr/0003-run-targeted-mutations-in-isolated-bun-processes.md)
- [ADR-0004: Fixed-file desktop preview](docs/adr/0004-build-the-desktop-preview-for-fixed-file-loading.md)
- [ADR-0005: Shared status schemas and bounded HTTP](docs/adr/0005-share-strict-status-schemas-over-bounded-http.md)
- [ADR-0006: Authenticated synthetic app server](docs/adr/0006-restrict-the-companion-to-authenticated-synthetic-reads.md)
- [ADR-0007: Scoped synthetic desktop status](docs/adr/0007-scope-desktop-status-reads-to-explicit-synthetic-configuration.md)

## Contributing

Read [coding standards](CODING_STANDARDS.md) for project patterns and tool documentation.
Read [AGENTS.md](AGENTS.md) for issue-tracker and domain-documentation conventions.
