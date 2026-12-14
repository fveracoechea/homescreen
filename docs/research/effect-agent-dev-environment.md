# Agent development environment for the Effect migration

Start [Homescreen #74][issue] with the development environment on a new migration branch.
Keep `main` unchanged for now.
Do not make a C3 run, a performance measurement, or a feasibility decision a prerequisite for starting.
This note covers the tooling slice, not device compatibility or a decision to merge.
Sources were checked on 2026-12-01 against Homescreen `361aed8` and the upstream releases cited below.

## What the repository already runs

- Bun `1.4.4`, Oxlint `1.93.0`, `oxlint-tsgolint` `7.0.2007`, and Oxfmt `0.78.0` are pinned.
  The typecheck uses `typescript7`, an alias for TypeScript `7.0.2`; the tooling workspace also declares `typescript` `6.0.3`.
  Neither Effect TSGo nor the Router lint plugin is in the lockfile.
  See [`package.json`][root], [`packages/tooling/package.json`][tooling] and [`bun.lock`][lock].
- `bun run typecheck` builds the current server declarations and checks populated projects separately.
  The root TypeScript config has references but no input files of its own.
  Preserve the existing project loop rather than replacing it with a single `-p tsconfig.json` invocation.
  See [`typecheck.ts`][typecheck] and the [root TypeScript config][tsconfig].
- `bun run lint` uses `.oxlintrc.json`, enables native type-aware linting, denies warnings, and reports unused disable directives.
  The wrapper sets `OXLINT_TSGOLINT_PATH` explicitly.
  Native correctness and unsafe-TypeScript checks coexist with JS plugins for Query, Bun tests and spacing.
  The current `bun --no-env-file run lint --format=agent` passed with the installed pins.
  See [`command.ts`][command], [`.oxlintrc.json`][config] and [Oxc's agent guide][oxc-agents].

## Effect diagnostics, the CLI and the language server

Effect diagnostics are named rules for Effect code. The LSP and CLI are ways to run those rules.
On TypeScript 7, Effect recommends `@effect/tsgo`, not the standalone `@effect/language-service` package.
The TSGo config still uses `compilerOptions.plugins[].name: "@effect/language-service"` as its config key.
See the [language-service README][legacy-lsp] and the [TSGo release README][tsgo].

| Surface                                                     | What it does                                                                                                                                                                       | Proposed role                                                                                        |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `effect-tsgo tsc@7.0.2 --lsp --stdio`                       | Runs the Effect-enhanced TypeScript language server with diagnostics, quick fixes and refactors.                                                                                   | Use it as the only TypeScript LSP in a client that supports custom server commands.                  |
| `effect-tsgo tsc@7.0.2 -p <project>`                        | Runs TypeScript checks and emits Effect findings as TypeScript diagnostics. Effect severity and the `ignoreEffect*InTscExitCode` options govern whether findings fail the command. | Keep `bun run typecheck` as the blocking command for compiler and Effect diagnostics.                |
| `effect-tsgo diagnostics --project <project> --format json` | Runs a separate typecheck to produce structured Effect findings.                                                                                                                   | Offer it for scripts and agent inspection when JSON helps. Do not run it again in the default check. |
| `effect-tsgo oxlint --type-aware`                           | Runs Oxlint with Effect's patched native binding and a supported type-aware backend. Effect's `effecttsgo/*` lint rules require this integration.                                  | Reserve this for an intentional choice to report Effect rules through Oxlint instead.                |

Sources: [TSGo commands and plugin options][tsgo], [diagnostics CLI source][diagnostics], and [Effect's Oxlint setup guide][effect-oxlint].
An LSP connection does not make the existing stock CLI fail.
If the branch uses Effect's Oxlint integration, choose one reporter for each Effect rule so the same finding does not appear twice.
The setup guide recommends disabling the LSP's Effect diagnostics when Oxlint owns them.

`@effect/tsgo@0.74.1` supports Homescreen's TypeScript `7.0.2` and Oxlint `1.93.0`.
For the **optional Effect Oxlint integration**, it lists `oxlint-tsgolint` `7.0.2006` and `7.0.2009`, not the installed `7.0.2007`.
Keep the stock backend pin if Effect checks run through `tsc`.
If choosing the native Effect Oxlint path, pin a supported backend such as `7.0.2009` and verify how the existing `OXLINT_TSGOLINT_PATH` wrapper interacts with it.
For `tsc` and the LSP, the explicit `tsc@7.0.2` command avoids relying on auto-discovery of the `typescript7` alias.
If a client needs to launch the stock compiler, the alternative `patch` command supports `--typescript-package` and modifies `node_modules`.
See the [release matrix and wrapper behavior][tsgo] and the [published package][tsgo-npm].

The Oxlint `strict` preset and the TSGo setup CLI's `--preset strict` both promote default-enabled rules to errors.
Neither turns on default-off rules such as `strictEffectProvide` and `deterministicKeys`.
The setup CLI writes TypeScript severities to `diagnosticSeverity`; that map is also editable directly.
The separate `diagnostics --strict` flag changes the exit status for warnings. It does not select the preset.
Start with checks such as `floatingEffect` and `leakingRequirements`.
Verify the configured service ID pattern and test the permitted entry points before enforcing `deterministicKeys` and `strictEffectProvide`.
Use `allowedUnstableApis` for the approved unstable APIs and a separate import restriction for forbidden packages.
The instability diagnostic checks stability tags; it is not a general import ban.
See the [Oxlint presets][effect-oxlint], [TSGo setup options][setup], [preset metadata][presets], and the rules for [floating effects][floating], [leaked requirements][leaking], [service IDs][keys] and [layer provision][provide].

## Oxlint and Homescreen boundaries

Keep one lint engine.
Use native Oxlint rules and file overrides for fixed import bans.
For example, `no-restricted-imports` can reject a literal import or re-export and explain the allowed replacement.
Its documented dynamic-import support covers literal sources, not computed paths.
See [Oxc's rule reference][restricted].

Use a small local JS plugin for Homescreen rules that need importer context or AST inspection:

- Reject sibling-module private imports and re-exports. Report the allowed public entry file.
  Use the current `main.ts` or `schemas.ts` policy for unmigrated code.
  Apply #74's `main.ts` entry rule only where the module has migrated, with an explicit generated-file exception if needed.
- Restrict imports from `packages/contracts` to public, client-safe entries.
  Block dependencies from contracts into apps, host runtime code, and upstream-only generated schemas.
  Keep shared RPC declarations, wire schemas and client-safe errors in contracts.
  Validate browser bundle isolation separately; an AST import check cannot prove it.
- Limit TV runtime construction and Effect execution to the approved runtime and Query boundaries.
  Check aliases, type-only imports, re-exports, and literal dynamic imports in fixtures where the rule claims to handle them.
  A JS rule can inspect syntax and scope, but cannot infer whether an arbitrary function returns an Effect or prove a transitive dependency property.

Oxlint's built-in Rust rules and the patched `effecttsgo` integration are separate from `jsPlugins`.
Its ESLint-compatible JS API is alpha and does not supply TypeScript type information, even with `--type-aware`.
Use the [JS plugin guide][oxc-js] and [custom rule guide][oxc-write] to define what these local checks can enforce.

[ADR-0002][adr-lint] already permits upstream Query and Jest rules but keeps repository conventions in prose rather than a custom enforcement framework.
Amend it narrowly on the migration branch to allow these architecture checks, not a second linter.
[ADR-0001][adr-runtime] already allows pure shared schemas and names type-only Hono RPC contracts.
Update that Hono wording when the shared runtime RPC contract lands.
Keep runtime isolation and separate typechecks; shared schema values do not permit shared server implementations.
See also the [current boundary rules][boundaries].

## TanStack rules

| Library                | Evidence and branch recommendation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Query                  | `@tanstack/eslint-plugin-query@5.107.1` is already loaded through a pass-through JS module. Keep the five selected rules. See the [Oxlint verification](#query-rules-under-oxlint) for their coverage and limits. [Query guide][query] · [Pinned package source][query-npm] · [Current config][config]                                                                                                                                                                                                                                                                                                                                          |
| Router                 | `@tanstack/eslint-plugin-router@1.162.0` is published but not installed, and the TV currently routes with `preact-iso`. Adopt the upstream `create-route-property-order` rule with the TanStack Router cutover. The rule source visits call expressions and fixes property order without a TS checker. The Router docs describe ESLint, not Oxlint support. Verify loading the exact plugin through `jsPlugins`, reporting a violation, and applying its fix. Scope it to Router code and exclude generated route output as needed. [Router guide][router] · [Published package][router-npm] · [Rule source][router-source] · [TV manifest][tv] |
| Form, Store and Charts | The TV pins `@tanstack/preact-form@1.30.5`, `@tanstack/preact-store@0.13.6` and `@tanstack/charts@1.5.0`. No first-party plugin was found in the inspected upstream trees, and the npm lookups for `@tanstack/eslint-plugin-form`, `-store` and `-charts` returned 404. Do not copy Query rules into stand-ins. Keep TypeScript and behavior tests for these libraries. [Form tree][form] · [Store tree][store] · [Charts tree][charts] · [TV manifest][tv]                                                                                                                                                                                     |

## First branch slice

1. Pin Effect TSGo and document how editors and agents start the same language server.
   Keep runtime-specific TS configs and a noninteractive `bun run typecheck`.
2. Keep `bun run lint --format=agent` as a short feedback command, with rule IDs and fixes in the messages.
   Point `AGENTS.md` at the installed Effect documentation that matches the dependency pin.
   Keep `bun run quality` as the full local and CI command.
3. Add narrow architecture rules and fixtures.
   Check that known-invalid examples fail and their allowed counterparts pass.
   Scope migration-only bans so existing Hono and Preact code still passes until its replacement lands.
4. Keep upstream Query rules now.
   Enable the upstream Router rule when route code exists, after an Oxlint fixture verifies it.

This note did not install Effect TSGo or the Router plugin.
The exact LSP client setup, the patched CLI and its exit status across workspace configs, the optional native Oxlint integration, new rule fixtures, and the Router fix under Bun remain unverified.
The existing lint baseline passed; no browser, C3, or migration build was run.

## Query rules under Oxlint

[#80][query-ticket] verified the five selected rules with Oxlint 1.93.0 and `@tanstack/eslint-plugin-query` 5.107.1.
The [fixtures][query-fixtures] use named Query imports and `useEffect` from `preact/hooks`.
The React run substitutes named imports from `@tanstack/react-query` and `react` without installing the React adapter.
This checks lint behavior, not React runtime compatibility.
Both adapters' valid examples exit 0.
Both invalid examples exit 1 with one diagnostic for each rule:

| Rule                            | Invalid example                             | Valid example                                |
| ------------------------------- | ------------------------------------------- | -------------------------------------------- |
| `exhaustive-deps`               | The key omits `id`, which `queryFn` reads.  | Include `id` in `queryKey`.                  |
| `no-unstable-deps`              | An effect depends on the whole hook result. | Depend on the destructured `data` instead.   |
| `no-rest-destructuring`         | A named `useQuery` result uses object rest. | Destructure only the fields the caller uses. |
| `infinite-query-property-order` | `getNextPageParam` precedes `queryFn`.      | Put `queryFn` before `getNextPageParam`.     |
| `mutation-property-order`       | `onError` precedes `onMutate`.              | Put `onMutate` before `onError`.             |

`no-rest-destructuring` does not flag rest destructuring of a wrapper that returns `UseQueryResult`.
That fallback needs TypeScript parser services, which the JS plugin does not receive even with `--type-aware`.
`no-void-query-fn` needs the same services and reports nothing for a query that resolves to `undefined`.
Keep it disabled.
The Query configuration stays unchanged, and Router lint activation stays with the router cutover.

Run the checks from the repository root in Bash.
The lint config excludes fixture files, so copy them to a temporary directory in the TV workspace.
`-A all` suppresses the native lint categories for the import-pattern probes without disabling the five configured Query rules.
The last command enables `no-void-query-fn` for that probe only.
It exits 0 with no diagnostics for either unsupported example.

```bash
probe=$(mktemp -d apps/tv/src/query-lint.XXXXXX)
trap 'rm -- "$probe"/{preact,react}-{valid,invalid,unsupported}.ts; rmdir -- "$probe"' EXIT
fixtures=packages/tooling/src/lint/fixtures/query
for example in valid invalid unsupported; do
  cp "$fixtures/$example.ts" "$probe/preact-$example.ts"
  sed -e 's|@tanstack/preact-query|@tanstack/react-query|' \
    -e 's|"preact/hooks"|"react"|' "$fixtures/$example.ts" > "$probe/react-$example.ts"
done

bun --no-env-file run lint -A all --format=agent "$probe"/{preact,react}-valid.ts
bun --no-env-file run lint -A all --format=agent "$probe"/{preact,react}-invalid.ts
bun --no-env-file run lint -A all -D query/no-void-query-fn --format=agent "$probe"/{preact,react}-unsupported.ts
```

[issue]: https://github.com/fveracoechea/homescreen/issues/74
[query-ticket]: https://github.com/fveracoechea/homescreen/issues/80
[query-fixtures]: ../../packages/tooling/src/lint/fixtures/query/
[root]: ../../package.json
[tooling]: ../../packages/tooling/package.json
[tv]: ../../apps/tv/package.json
[lock]: ../../bun.lock
[tsconfig]: ../../tsconfig.json
[typecheck]: ../../packages/tooling/src/typecheck.ts
[command]: ../../packages/tooling/src/command.ts
[config]: ../../.oxlintrc.json
[boundaries]: ../../CODING_STANDARDS.md#module-and-runtime-boundaries
[adr-runtime]: ../adr/0001-isolate-runtime-checks-under-bun.md#decision
[adr-lint]: ../adr/0002-use-oxlint-and-oxfmt.md#decision
[tsgo]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/README.md
[tsgo-npm]: https://registry.npmjs.org/@effect%2ftsgo/0.74.1
[legacy-lsp]: https://github.com/Effect-TS/language-service#readme
[diagnostics]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/_packages/tsgo/src/cli/index.ts#L142-L204
[setup]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/_packages/tsgo/src/cli/setup/options.ts
[presets]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/_packages/tsgo/src/metadata.json
[effect-oxlint]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/docs/README.md
[floating]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/docs/rules/floating-effect.md
[leaking]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/docs/rules/leaking-requirements.md
[keys]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/docs/rules/deterministic-keys.md
[provide]: https://github.com/Effect-TS/tsgo/blob/e63816001277424d022f26f5459a5a1496b23de2/docs/rules/strict-effect-provide.md
[oxc-agents]: https://oxc.rs/docs/guide/usage/coding-agents.html
[restricted]: https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-restricted-imports.html
[oxc-js]: https://oxc.rs/docs/guide/usage/linter/js-plugins.html
[oxc-write]: https://oxc.rs/docs/guide/usage/linter/writing-js-plugins.html
[query]: https://tanstack.com/query/latest/docs/eslint/eslint-plugin-query#oxlint
[query-npm]: https://registry.npmjs.org/@tanstack/eslint-plugin-query/-/eslint-plugin-query-5.107.1.tgz
[router]: https://tanstack.com/router/latest/docs/eslint/eslint-plugin-router
[router-npm]: https://registry.npmjs.org/@tanstack%2feslint-plugin-router/1.162.0
[router-source]: https://github.com/TanStack/router/blob/7d3d3cac8c8d89a117a2c9eb879593e0b73c3fbe/packages/eslint-plugin-router/src/rules/create-route-property-order/create-route-property-order.rule.ts
[form]: https://github.com/TanStack/form/tree/65b83fe6b96cc0c23e1506e90bcf235444624c1f
[store]: https://github.com/TanStack/store/tree/3ee69b992064601698d83c75a223e13477b76404
[charts]: https://github.com/TanStack/charts/tree/77c65df2c67ba305577642febaca4388a7cd7083
