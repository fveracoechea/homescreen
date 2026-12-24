# Code style

Pick the guidance for your task and check the owning workspace manifest and root catalog before applying upstream examples.

## Pick the task

- React rendering, effects, or loading: Load `react-best-practices`.
- React component APIs, compound components, or shared component state: Load `react-composition`.
- Module boundaries, public interfaces, or Effect services and Layers: Load `deep-modules`.
- TanStack routing, queries, mutations, forms, or charts: Load `tanstack-tools` and check for a matching [Intent skill](#intent-skills).
- Sorting, filtering, lookups, or iteration: Load `collections-and-iteration`.
- Deciding whether a unit test earns its place or whether an assertion catches a regression: Load `unit-testing`.
- TV routes: Read the [packaged routing decision](docs/adr/0009-use-react-and-eager-tanstack-router-on-the-tv.md) before changing navigation or URL handling.
- TV previews: Keep preview data in the UI so it never crosses the app-server boundary as live data.
- Schema ownership: See [ADR-0010](docs/adr/0010-share-effect-rpc-media-contracts.md) before generating upstream schemas or changing a shared contract.

## Module and runtime boundaries

The import boundary check follows literal imports and re-exports, including types. Verify bundle isolation separately when needed.
See [ADR-0002](docs/adr/0002-use-oxlint-and-oxfmt.md) for the lint policy.

### Effect service entries

See the [local entry check](packages/tooling/src/lint/effect-module-plugin.ts) for the service declarations it recognizes.

### TV Effect execution

- When a new Query option file needs to run effects, add it to the allowlist in the [TV Effect lint rule](packages/tooling/src/lint/tv-effect-plugin.ts).
- Use JSON RPC bodies on the TV. Chromium 94 lacks streaming uploads, `AbortSignal.any`, and `URL.canParse`, which `Schema.URLFromString` calls.

## Intent skills

Use the root `intent` script for `list` and `load`. If Intent or a matching skill is unavailable, report it and continue with the installed guidance.
Use [TanStack CLI](https://tanstack.com/cli/latest) `search-docs` to look up APIs, and check examples against the installed version.

## Verification

- For Markdown-only changes, check formatting and whitespace. Run `operator code-style` when changing this guide.
- For other changes, run `bun run verify`. Run `bun run quality` for code and dependency changes.

## Upstream references

- [Bun APIs](https://bun.com/llms.txt), [check](https://bun.com/docs/runtime/check.md), [test](https://bun.com/docs/test.md),
  [lint](https://bun.com/docs/lint.md), and [format](https://bun.com/docs/format.md).
- [React](https://react.dev/reference/react) and [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview).
- [Orval](https://orval.dev/llms.txt) and [Oxc](https://oxc.rs/llms.txt).
- [Tailwind Variants](https://www.tailwind-variants.org/llms.txt) documents v4.
