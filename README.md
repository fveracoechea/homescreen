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
