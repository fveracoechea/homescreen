# Coding standards

Check installed versions in [package.json](package.json) before applying upstream examples.

- Use native Preact 11 and `preact/hooks`, not React APIs or renderer aliases.
  Write named function components with a typed `props` parameter and destructure it inside the function.
  See the [Preact docs](https://preactjs.com/llms.txt) and [project hooks, state, refs, and routing guidance](docs/agents/preact.md).
- Use Tailwind CSS utilities and module-level `tv()` recipes for long or conditional styles.
  Keep class strings within 80 characters and pass overrides through the recipe's `class` option.
  See [Tailwind CSS v3](https://v3.tailwindcss.com/docs/utility-first), [Tailwind Variants](https://www.tailwind-variants.org/llms.txt), and [component conventions](docs/quality.md#component-style).
  This project pins Tailwind Variants 0.3.1 with Tailwind CSS 3; the current Variants docs describe v4.
- Keep remote data, loading states, and errors in `@tanstack/preact-query`, not mirrored local state or fetching effects.
  Load package-shipped guidance through [Intent](AGENTS.md#intent-skills) when available.
  See the [Preact Query docs](https://tanstack.com/query/latest/docs/framework/preact/overview) and [project state guidance](docs/agents/preact.md#choose-the-state-owner).
- Validate boundary data with Zod schemas and use schema-backed Better Fetch clients for HTTP.
  Infer request and response types from schemas instead of asserting unvalidated data.
  See [Zod](https://zod.dev/llms.txt), [Better Fetch](https://better-fetch.vercel.app/docs), and the [project HTTP contract](docs/companion-http.md).
- Keep feature internals private and shared UI independent of features.
  Import across features through `main.ts` or `schemas.ts`, not generic barrels.
  Keep browser, companion, native, and tooling runtimes separate.
  See [module and runtime boundaries](docs/quality.md#module-and-runtime-boundaries).
- Use Bun for dependencies, scripts, builds, and isolated tests; Bun does not run on the TV.
  Keep tests beside the code they exercise.
  See [Bun](https://bun.com/llms.txt), [quality commands](docs/quality.md), and [targeted mutation checks](docs/mutation.md).
- Use strict TypeScript and interfaces for object shapes; avoid `any`, unsafe assertions, and unhandled promises.
  Let Oxfmt and Oxlint enforce formatting and lint rules.
  Run `bun run quality` before delivery.
  See [Oxc](https://oxc.rs/llms.txt), [TypeScript settings](tsconfig.base.json), and the [lint adoption table](docs/lint-adoption.md).
