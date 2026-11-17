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

The quality tooling, desktop preview, and isolated synthetic companion status flow are runnable.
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

The development server listens on `127.0.0.1:3000`; set `PORT` to select another port.
Reload to rebuild changes; there is no HMR.
Open `dist/index.html` directly after building, or use `index.html?route=%2Fsettings` for settings.

`quality` runs version, format, lint, type, isolated test, build, and real-browser checks, as CI does.
Use `bun run test <test-path>` for a targeted test and `bun run coverage` for Bun-executed coverage.
Missing tools and empty test discovery fail rather than skip.
See [ADR-0001](docs/adr/0001-isolate-runtime-checks-under-bun.md) and [ADR-0004](docs/adr/0004-build-the-desktop-preview-for-fixed-file-loading.md) for the quality and browser decisions.

The Nix shell supplies Chromium, NSS tools, and OpenSSL, but not Bun.
Without Nix, provide Chromium, `certutil`, OpenSSL, D-Bus session tools, and `ps` on `PATH`.
Use `BUN_CHROME_PATH` to select the browser.
Browser tests use disposable profiles and trust stores, with security checks enabled.
Secret-free diagnostics remain outside Git in the printed `/tmp/opencode/homescreen-browser-*` directory.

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
Current totals are 173 emitted, 19 runnable through synthetic tested public registrations, 37 quarantined, 117 emitted-deferred, and zero ungenerated.
Generated authentication schemas do not provide login or provisioning.
`DELETE /4/{list_id}` remains source-faithful and quarantined; no destructive route is guessed.
Raw snapshots and provenance remain immutable; current classification lives in generated ledgers and the complete inventory.

`quality` runs the public `media-api:check` through `tools/media-api/generate.test.ts` within the isolated test suite.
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
The ordinary app has 79 total inputs, no media registry or MSW/tooling/server configuration, and only the authorized pure companion status schemas.
External `report.json` and metafiles contain complete input lists and hashes; reruns record their own source identity.

## Mutation checks

Run explicit targets for changed Bun-executed logic or tests, as described in [ADR-0003](docs/adr/0003-run-targeted-mutations-in-isolated-bun-processes.md).

```sh
bun run mutate companion/src/home-status/schemas.ts
bun run mutate --since origin/main
```

Targets must be literal checkout-relative paths with direct beside-tests.
For test-only changes, select the owning unit without `--since`.
Report survivors, incomplete execution, and suppressions separately; only assertion failures count as killed mutants.
Mutation checks stay outside ordinary quality and CI.
Run `bun run test:mutation` when changing the mutation tool.

## Local authenticated app server

`app-server/src/main.ts` runs the real Hono application on Bun.
It reuses the reviewed companion ingress, authentication and synthetic status capabilities without renaming their historical paths.
This implements local status and health, not all of #12 or production connectivity.
Recommendations, actions, packaging, deployment and physical TV validation remain separate work.

Start with `bun --no-env-file run app-server:start` in the pinned development environment.
Supply private JSON through `APP_SERVER_CONFIG`, not a command argument, committed file or `.env`.
The root object has exactly one `host` field.
Its value follows the existing `companion/src/config.ts` contract:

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
No wildcard credentialed CORS, discovery, mutation or credential-management route exists.

The host API is `AppServer.start({ host })`, which returns `server.url`, `server.port`, `server.stop()` and `replaceCredentials(input)`.
`AppServer.create({ host })` exposes the same Hono application for in-process Request/Response checks, without opening a listener.
SIGINT and SIGTERM stop the command and remove only its owned private sockets.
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
nix develop --no-update-lock-file --command bun --no-env-file test --isolate app-server/src/main.test.ts
nix develop --no-update-lock-file --command bun --no-env-file test --isolate app-server/src/main.socket.test.ts app-server/src/main.startup.test.ts
```

These checks create disposable TLS material, ephemeral credentials and local synthetic upstreams.
They never require real `.env`, TMDB, HA or device calls.
The existing browser suite separately verifies fixed-file delivery, launcher independence and synthetic status lifecycle.
See ADR-0001, ADR-0005 and ADR-0006 for runtime sharing and security decisions.

### Cached synthetic recommendations

The optional recommendation read extends the status-only configuration described above.
The strict root now accepts `host` and an optional `recommendations` subsection.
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
The pure owned wire contracts live in `app-server/src/recommendations/schemas.ts`.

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
nix develop --no-update-lock-file --command bun --no-env-file test --isolate app-server/src/recommendations/main.socket.test.ts
nix develop --no-update-lock-file --command bun --no-env-file test --isolate app-server/src/recommendations
nix develop --no-update-lock-file --command bun --no-env-file run quality
bun --no-env-file run mutate --since 6ae3292e1a2aa966c14bbd1292906f1610afdc2f app-server/src/recommendations/main.ts app-server/src/recommendations/config.ts app-server/src/recommendations/schemas.ts
```

The socket suite proves real authenticated server/cache behavior separately from Hono handler checks.
The pure-contract consumer test invokes the actual compiler and executes Better Fetch against a local HTTP fixture.
It rejects invalid route/input/output assumptions and validates malformed data at runtime.
Existing full browser checks remain separate evidence for ordinary no-network startup, launcher/navigation independence and fixed-file behavior.
This completes only the bounded recommendation-read subset of #12.
Configured HA actions, remaining provisioning/refresh acceptance, #13/#14 UI integration and phase 4 packaging/deployment remain open.
No real TMDB/HA requests, token persistence, device provisioning or writes are authorized here.

## Synthetic companion

Run `bun companion/src/main.ts` with private JSON configuration in `COMPANION_CONFIG` and writable `/tmp/opencode` storage.
The loopback-only service requires explicit TLS material, credential digests, origins, a synthetic entity, and synthetic upstream configuration.
Never put real configuration in shell commands, Git, logs, or artifacts.
No production provisioning or deployment command exists.
Run `bun run test companion/src/` for host checks; TLS fixtures require OpenSSL.

## Architectural decisions

- [ADR-0001: Runtime isolation and Bun quality checks](docs/adr/0001-isolate-runtime-checks-under-bun.md)
- [ADR-0002: Oxlint with a narrow ESLint fallback](docs/adr/0002-use-oxlint-with-a-narrow-eslint-fallback.md)
- [ADR-0003: Targeted mutation checks](docs/adr/0003-run-targeted-mutations-in-isolated-bun-processes.md)
- [ADR-0004: Fixed-file desktop preview](docs/adr/0004-build-the-desktop-preview-for-fixed-file-loading.md)
- [ADR-0005: Shared status schemas and bounded HTTP](docs/adr/0005-share-strict-status-schemas-over-bounded-http.md)
- [ADR-0006: Authenticated synthetic companion](docs/adr/0006-restrict-the-companion-to-authenticated-synthetic-reads.md)
- [ADR-0007: Scoped synthetic desktop status](docs/adr/0007-scope-desktop-status-reads-to-explicit-synthetic-configuration.md)

## Contributing

Read [coding standards](CODING_STANDARDS.md) for project patterns and tool documentation.
Read [AGENTS.md](AGENTS.md) for issue-tracker and domain-documentation conventions.
