# Coding standards

Check installed versions in [package.json](package.json) before applying upstream examples.

- Use native Preact 11 and `preact/hooks`, not React APIs or renderer aliases.
  Before changing components, hooks, state, or routing, read [Preact guidance](docs/agents/preact.md).
  See the [Preact docs](https://preactjs.com/llms.txt).
- Use Tailwind CSS utilities and module-level `tv()` recipes for long or conditional styles.
  See [component style](docs/agents/preact.md#component-style) and [Tailwind CSS v3](https://v3.tailwindcss.com/docs/utility-first).
  This project pins Tailwind Variants 0.3.1 with Tailwind CSS 3; the current [Variants docs](https://www.tailwind-variants.org/llms.txt) describe v4.
- Keep remote data, loading states, and errors in `@tanstack/preact-query`, not mirrored local state or fetching effects.
  Load package-shipped guidance through [Intent](AGENTS.md#intent-skills) when available.
  See the [Preact Query docs](https://tanstack.com/query/latest/docs/framework/preact/overview) and [project state guidance](docs/agents/preact.md#choose-the-state-owner).
- Validate boundary data with Zod schemas and use schema-backed Better Fetch clients for HTTP.
  Infer request and response types from schemas instead of asserting unvalidated data.
  See [Zod](https://zod.dev/llms.txt), [Better Fetch](https://better-fetch.vercel.app/docs), and [ADR-0005](docs/adr/0005-share-strict-status-schemas-over-bounded-http.md).
- Keep feature internals private and shared UI independent of features.
  Import across features through `main.ts` or `schemas.ts`, not generic barrels.
  Keep browser, companion, native, and tooling runtimes separate.
  See [module and runtime boundaries](#module-and-runtime-boundaries).
- Use Bun for dependencies, scripts, builds, and isolated tests; Bun does not run on the TV.
  Keep tests beside the code they exercise.
  See [Bun](https://bun.com/llms.txt) and [development commands](README.md#development).
- Use strict TypeScript and interfaces for object shapes; avoid `any`, unsafe assertions, and unhandled promises.
  Let Oxfmt and Oxlint enforce formatting and lint rules.
  Run `bun run quality` before delivery.
  See [Oxc](https://oxc.rs/llms.txt), [TypeScript settings](tsconfig.base.json), and [ADR-0002](docs/adr/0002-use-oxlint-with-a-narrow-eslint-fallback.md).

## Module and runtime boundaries

[ADR-0001](docs/adr/0001-isolate-runtime-checks-under-bun.md) records the isolation decision.
A module entry exports its PascalCase interface object and necessary types, without additional value exports.
Shared components cannot depend transitively on features, Query, webOS, or server/tooling runtimes.
Only pure public wire schemas cross application runtime boundaries; schema entries import only Zod or other schema entries.
Browser code cannot import Bun or Node; TV code cannot import Bun or the browser renderer.
Computed dynamic imports require tooling ownership.
Adding path aliases requires resolver and boundary-probe changes in the same commit.

The executable lint policy lives in `.oxlintrc.json`, `tools/lint/fallback.ts`, and `tools/lint/boundaries.ts`.
Inspect native rules with `bun node_modules/oxlint/bin/oxlint --print-config`.
Source-graph checks do not replace resolved browser-bundle checks.
