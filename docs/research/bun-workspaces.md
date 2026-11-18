# Bun workspace conversion research

Implementation follow-up: the five-workspace conversion also extracts the already-shared generated recommendation contract.
The server owns TLS test support, avoiding the provisional tooling/server dependency cycle below.
The complete TV inventory remains intact; the same Orval output also supplies the shared recommendation export and drift check.
Bun 1.4.4 requires explicit Preact JSX settings for root commands and package-CWD execution.
The notes below record pre-conversion research, not final verification results.

Use the approved five-package layout after the backend and TV UI branches settle.
Keep one root lockfile, source exports, and thin root commands; do not add Nx or Turborepo.
This note identifies migration work, not completed compatibility tests.

Checked 2026-11-17 against current official documentation and these repository snapshots:

- Research checkout: detached HEAD `cbf1ddc8a98ddbe783720cf3530c3bdbbf838787`.
- Completed backend: `refactor/consolidate-app-server`, HEAD `c906f3cc94f24c7575f7f8d404314a27c4a616af`, read-only inspection.
- TV UI work remains concurrent and was not inspected; repeat the path inventory after its review.
- The installed CLI reports Bun `1.4.4`.
  `package.json`, `.bun-version`, `tools/runtime.ts`, and `.github/workflows/quality.yml` pin that version.
  TypeScript is `6.0.3`; the checker uses `typescript7`, an alias for `typescript@7.0.2`.
- Installed Intent ran with `--no-install`, warned about its stale installation, and found no intent-enabled packages.
  No replacement was downloaded.

Local paths below describe the backend HEAD unless stated otherwise.
The research checkout contains the earlier `companion/` layout; do not migrate that obsolete layout.

## Layout and manifests

- `apps/tv`, named `@homescreen/tv`, owns settled browser `src/`, `index.html` and local runtime/test configs.
- `apps/server`, named `@homescreen/server`, owns settled `app-server/src/`, including its own `src/modules/`.
- `packages/contracts`, named `@homescreen/contracts`, owns actual browser/server shared pure schemas, initially home status only.
- `packages/tsconfig`, named `@homescreen/tsconfig`, owns reusable compiler options, not package file selections.
- `packages/tooling`, named `@homescreen/tooling`, owns existing `tools/` contents under `src/`, beside-tests, generator inputs and runners.

Set every manifest to `private: true`, with a unique name and `version: "0.0.0"`.
Use `type: "module"` for code packages.
Keep root `name: "homescreen"`, exact Bun metadata, and `workspaces: ["apps/*", "packages/*"]`.
Use `workspace:*` for local dependency edges. [Workspaces][workspaces]

The linked tutorial says root manifests should contain no dependency fields.
The detailed workspace reference explicitly demonstrates root `devDependencies` with `workspace:*`.
This is tutorial advice, not a Bun runtime prohibition. [Guide][guide] [Workspaces][workspaces]
The approved dependency-free root is practical: commands can execute tooling source by its repository path.

### Dependency allocation

Preserve the current exact versions during the move; do not combine upgrades with relocation.
Classify browser libraries as runtime dependencies even though Bun bundles them before delivery.
The current root puts `preact` and Preact Query under development dependencies; fix their ownership when splitting manifests.
The following lists account for every current direct dependency in `package.json`.

- TV `dependencies`: `@homescreen/contracts: workspace:*`, `@better-fetch/fetch: 1.3.3`, `@tanstack/preact-query: 5.107.1`, `preact: 11.2.0`, `preact-iso: 2.12.2`, `tailwind-variants: 0.3.1`, `zod: 4.6.7`.
- TV `devDependencies`: `@homescreen/tsconfig: workspace:*`, `@types/bun: 1.4.4`, `happy-dom: 20.8.4`, `msw: 3.0.6`, `preact-render-to-string: 6.8.3`.
- Server `dependencies`: `@homescreen/contracts: workspace:*`, `@better-fetch/fetch: 1.3.3`, `@t3-oss/env-core: 0.13.11`, `hono: 4.13.19`, `zod: 4.6.7`.
- Server `devDependencies`: `@homescreen/tsconfig: workspace:*`, `@homescreen/tooling: workspace:*`, `@types/bun: 1.4.4`.
- Contracts `dependencies`: `zod: 4.6.7`.
- Contracts `devDependencies`: `@homescreen/tsconfig: workspace:*`, `@types/bun: 1.4.4` if its moved beside-tests use `bun:test`.
- Tsconfig has no runtime dependencies.
- Tooling `devDependencies`: `@homescreen/tsconfig`, TV, server and contracts as `workspace:*` where its checks/fixtures consume them; external packages below.

Tooling owns these existing developer dependencies:

- `@stryker-mutator/core: 10.1.1`, `@tanstack/eslint-plugin-query: 5.107.1`, `@tanstack/intent: 0.5.6`, `@tanstack/oxlint-config: 0.2.0`.
- `@types/bun: 1.4.4`, `@types/estree: 1.0.9`, `@typescript-eslint/utils: 8.72.2`.
- `eslint: 10.15.0`, `eslint-config-preact: 2.0.0`, `eslint-plugin-jest: 29.17.0`, `eslint-plugin-react-hooks: 7.1.1`.
- `orval: 8.48.0`, `oxfmt: 0.78.0`, `oxlint: 1.93.0`, `oxlint-tsgolint: 7.0.2007`, `tailwindcss: 3.4.19`.
- `typescript: 6.0.3`, `typescript-eslint: 8.72.2`, `typescript7: npm:typescript@7.0.2`.
- Also declare its own direct fixture/probe imports: Better Fetch `1.3.3`, Preact Query `5.107.1`, MSW `3.0.6`, Preact `11.2.0`, Tailwind Variants `0.3.1`, Zod `4.6.7`.

Evidence includes `tools/build/build.ts`, `tools/lint/{boundaries,fallback,component-style,feature-reads}.ts`, `tools/media-api/`, and `tools/mutation/executor.ts`.
Generated test-program strings also import packages; a static import-only audit misses them.
Server socket tests import `tools/testing/tls.ts`; expose that test helper as `@homescreen/tooling/testing/tls` and keep its dependency development-only.
Tooling fixtures also consume server code, so preserving these tests creates a development-only dependency cycle.
Keep root quality orchestration explicit rather than assuming an acyclic all-workspaces build order.
Keep currently unused preset dependencies in tooling during relocation, or remove them in a separately justified cleanup.
`preact-render-to-string` appears in TV tests, not the ordinary browser implementation.
MSW remains development-only; generation dependencies do not belong in the TV runtime manifest.

Repeat exact pins for the few shared versions initially.
Bun catalogs can centralize these later, but are not required for workspace linking. [Catalogs][catalogs]
Declare each direct import in its owning package even when another package declares the same version.
Matching versions allow deduplication; they do not guarantee a single physical instance under every peer graph. [Isolated installs][isolated]

## Shared contracts and source resolution

Move `app-server/src/modules/home-status/schemas.ts` and its pure beside-tests into `packages/contracts/src/home-status/schemas.ts`.
`src/modules/home-control/client.ts` currently imports that server file directly.
No other server module enters the ordinary browser source graph at the inspected HEAD.
Leave server-only action, health and recommendation schemas with their server features until a real second runtime consumes them.

Use one explicit contract export, not a broad barrel:

```json
{
  "name": "@homescreen/contracts",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "exports": { "./home-status/schemas": "./src/home-status/schemas.ts" },
  "dependencies": { "zod": "4.6.7" }
}
```

Bun executes TypeScript sources and respects package exports.
TypeScript's existing `moduleResolution: "Bundler"` follows exports too. [Bun resolution][resolution] [TypeScript resolution][ts-resolution]
The same `.ts` target can therefore serve Bun and the browser bundler without a contracts build.
This is an internal Bun/bundler package, not a promise of Node or unbundled-browser compatibility.
Verify the actual browser-target build and both pinned compilers before accepting it.
Do not add `paths` aliases for sibling packages; they bypass real package exports resolution. [TypeScript resolution][ts-resolution]

Keep generated TMDB contracts under `apps/tv/src/modules/media-api/generated/` initially.
They currently belong to the TV media capability, not the owned status protocol.
Keep raw OpenAPI inputs, overlays and generation logic with tooling; update its output paths explicitly.
Do not export the whole TMDB inventory through `packages/contracts` merely because schemas are pure.
Extract a genuinely shared subset only when server code consumes it, with generation ownership kept explicit.
Preserve ADR-0005's strict status schemas and ADR-0008's separate third-party response policy.

Contracts may import Zod and other pure contract files only.
Reject Hono, Bun/Node APIs, T3 environment modules, credentials, server entry points and transport implementations.
Update both import-graph guards and browser metafile checks; package exports alone are not a browser-safety check.
Remove the current `app-server/**/schemas.ts` browser exception once its consumers use contracts.

## Compiler presets

Move reusable options from `tsconfig.base.json` into `packages/tsconfig/base.json`.
Provide browser and Bun presets for `lib`, explicit `types`, and JSX where appropriate.
Expose those JSON files explicitly and extend them as `@homescreen/tsconfig/browser.json` or `@homescreen/tsconfig/bun.json`.
Keep `include`, `exclude`, `files`, `references`, `rootDir`, `outDir` and any build-info paths in local configs.
Relative inherited paths resolve from the file that declares them, not the consuming package. [TypeScript extends][ts-extends]
`files`, `include` and `exclude` replace inherited lists; `references` is not inherited.
Do not put `./src`, app output paths or fixture selections in shared presets.

Retain separate browser, Bun-server, tooling, browser-fixture and test type environments.
Browser production keeps `types: []`; tests and Bun programs explicitly opt into `types: ["bun"]`.
Keep Bun type declarations available to each package that requests them, not only tooling.
Source-export contracts can enter a consuming TypeScript program outside its app directory.
Do not force a narrow `rootDir: "src"` onto that no-emit program; omit it unless the local configuration needs it.

The root `tsconfig.json` already lists runtime configs as references, but `tools/typecheck.ts` actually invokes separate `-p` checks.
Preserve that no-emit checking model; workspace conversion does not require `tsc -b` or declaration builds.
Real referenced build dependencies require `composite` and declaration-output considerations. [Project references][ts-references]
Do not turn the current editor references into a new build graph accidentally.

## Tooling and path-sensitive checks

Package ownership and working directory are separate decisions.
Use repository-root paths for operator-facing targets and mutation selection.
Launch root convenience commands with explicit tooling source paths, for example `bun packages/tooling/src/build/build.ts`.
Define tooling-package scripts to enter the repository root before invoking those same entry points.
Otherwise `bun run --filter @homescreen/tooling build` changes the working directory and breaks current relative paths. [Filters][filter]
Keep root `preinstall` as a direct dependency-free runtime-check script; it must work before dependencies exist.
Resolve the lockfile from an explicit repository root, not an incidental package working directory.

- `tools/build/{build,dev,artifacts}.ts`: move entrypoint, HTML, CSS content glob and output paths.
  Keep IIFE, no splitting, disabled environment substitution and credential canary.
  Normalize metafile paths before checks, including isolated-store package paths.
- `tools/typecheck.ts`, all `tsconfig*.json`: replace runtime discovery globs and config paths.
  Include contracts and moved tooling; do not silently skip populated packages.
- `.oxlintrc.json`, `tools/lint/{fallback,boundaries,stable-client,feature-reads,query-input-object,component-style}.ts`: rewrite plugin paths, runtime/module regexes, source globs, parser projects and negative probes.
  Resolve bare workspace contract imports into the checked graph instead of treating them as unknown externals.
- `.oxfmtignore`, `.gitignore`, `tools/quality/commands.test.ts`: update nested artifact/fixture ignores and command expectations.
  Keep root formatting scope and existing fixture exceptions.
- `tools/testing/{browser,browser-case,scenario}.ts`, `tools/testing/fixtures/`: update discovery, literal source allowlists, source references, subprocess entry paths, build output and file URLs.
  Preserve bounded cleanup and synthetic-only fixtures.
- `tools/media-api/`: rewrite output/read paths, generated imports in strings, retained-cost temporary entrypoints and complete mock-build copies.
  Keep pinned local inputs and drift checks.
- `tools/mutation/{selection,budget,cli,runner}.ts`: rewrite allowed roots and browser-tool budget allowlists.
  Keep root-only selection, ignored secrets, bounded snapshots, beside-test selection and assertion-only kill accounting.
- `.github/workflows/quality.yml`, `flake.nix`: keep root frozen install and root quality/coverage entrypoints.
  The existing Nix shell supplies browser/TLS tools, with no app-source glob or Bun installation to migrate.

Do not resolve CLI binaries through root `node_modules/.bin` or literal package locations.
Resolve compiler, Tailwind, formatter and linter entrypoints from tooling's declared dependencies.
The root `intent` command currently hardcodes `node_modules/@tanstack/intent/dist/cli.mjs`; change its package ownership and resolution.
Root lint configuration currently names external plugins, so verify config-relative plugin resolution with isolated installs.
A tooling-owned lint config plus an explicit absolute invocation is preferable to public-hoisting plugins just to preserve the old lookup.
Retain root formatter ignore paths explicitly if configuration moves.

### Installation, tests and mutation snapshots

The current `bun.lock` has `configVersion: 1` but only the root workspace.
Current docs default that version to isolated linking once workspaces exist. [Isolated installs][isolated]
Make `[install] linker = "isolated"` explicit in `bunfig.toml` to avoid relying on that transition.
Keep the existing lockfile and regenerate it once with Bun 1.4.4; do not delete it or request dependency upgrades.
Review package-resolution changes and validate a frozen install in a fresh disposable checkout.
Current docs describe fallback hoisting caveats, so do not treat isolated installs as a complete undeclared-import or security boundary.
Do not add newer install options without verifying them on the pinned CLI.

Keep root `bun test --isolate` as the aggregate suite and retain merged coverage output.
The installed 1.4.4 help explicitly supports `--isolate`; current docs describe fresh globals and module registries per file. [Test isolation][test-isolation]
Workspace boundaries do not replace test-file isolation.
Do not introduce parallel tests during relocation; several tests change directories or manage subprocesses.
Keep HTTP mocks behind the existing injected MSW boundary, not a new global workspace preload.
When existing module mocks move, verify their resolved package identity and import timing.
`mock.restore()` does not remove `mock.module()` replacements. [Mocks][mocks]

Several `tools/media-api/*.test.ts` fixtures symlink only root `node_modules` into temporary trees.
That no longer reproduces package-local dependencies with isolated linking.
More seriously, `tools/mutation/cli.ts` snapshots source but symlinks the original root `node_modules`.
Workspace links can then resolve contracts or app code in the original checkout instead of the mutated snapshot.
Recreate local workspace links against copied snapshot packages; share only external dependency storage where safe.
Prove that a mutated contract import resolves inside the snapshot, not merely that its test command succeeds.
Update fixture copies and workspace-local dependency links together; do not fix failures by enabling runtime auto-install.

## Migration order and validation

1. Finish independent reviews of the backend and TV UI branches; record the combined starting HEAD.
2. Use a separate conversion worktree with independent dependencies and output directories.
   Do not move files, switch linkers or install dependencies in the running tab-2 server's checkout.
3. Move settled TV/server roots and tooling together with manifests, source imports and path-sensitive checks.
   Extract only the shared status schemas and compiler options described above.
4. Update dependency ownership, root commands and local configs; regenerate only the root lockfile.
5. Run the commands below in the conversion worktree, then repeat frozen installation in a fresh checkout.
6. Review negative boundary probes, synthetic HTTP/browser evidence and snapshot-resolution tests before merging.
   Leave the existing server process untouched; starting a replacement requires a later explicit cutover.

Proposed post-conversion commands, preserving the current root command names:

```sh
bun --version
bun install
bun install --frozen-lockfile
bun run format:check
bun run lint
bun run typecheck
bun test --isolate ./packages/contracts
bun run test
bun run media-api:check
bun run media-api:retained-cost
bun run build
bun run test:mutation
bun run mutate apps/tv/src/modules/home-control/client.ts
bun run mutate packages/contracts/src/home-status/schemas.ts
nix develop --no-update-lock-file --command bun run quality
nix develop --no-update-lock-file --command bun run coverage
bun run --filter @homescreen/tooling build
```

Use the CI-selected sandboxed Chrome through `BUN_CHROME_PATH` when reproducing the workflow.
Mutation targets must retain owning beside-tests; adjust only if the settled UI branch renames the target.
Check `apps/tv/dist/metafile.json` for zero server/tooling/Bun/T3 environment inputs and preserved credential-canary rejection.
Keep browser scenarios synthetic and credentials absent.
Do not start the real app server as a migration check.
These commands are follow-up acceptance checks, not commands executed during this research.

No new ADR appears necessary for a path/package conversion that preserves ADR-0001, ADR-0003, ADR-0005 and ADR-0008.
Update the literal `tools/` and `src/modules/media-api/` conventions in `CODING_STANDARDS.md` during implementation.
Do not change HTTP policy, production TMDB authority, TV packaging, provisioning or physical-device behavior.
Current upstream docs are rolling documentation, not a versioned guarantee for every Bun 1.4.4 option.
Source exports, isolated plugin resolution and snapshot links remain migration tests, not proven compatibility claims.

## Primary sources

[guide]: https://bun.com/guides/install/workspaces.md
[workspaces]: https://bun.com/docs/pm/workspaces.md
[filter]: https://bun.com/docs/pm/filter.md
[isolated]: https://bun.com/docs/pm/isolated-installs.md
[catalogs]: https://bun.com/docs/pm/catalogs.md
[resolution]: https://bun.com/docs/runtime/module-resolution.md
[test-isolation]: https://bun.com/docs/test/parallel.md
[mocks]: https://bun.com/docs/test/mocks.md
[ts-extends]: https://www.typescriptlang.org/tsconfig/extends.html
[ts-resolution]: https://www.typescriptlang.org/docs/handbook/modules/reference.html#packagejson-exports
[ts-references]: https://www.typescriptlang.org/docs/handbook/project-references.html

Documentation discovery used the official [Bun index](https://bun.com/llms.txt).
