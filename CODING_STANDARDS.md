# Coding standards

Check the owning workspace's `package.json` and resolve any `catalog:` versions from the root `package.json` before applying upstream examples.

- Use React 19 and React DOM without renderer aliases.
  Before changing components, hooks, state, or routing, read [React guidance](docs/agents/react.md).
  See the [React docs](https://react.dev/reference/react).
- Import `lucide-react` icons as named values whose local binding ends with `Icon`, such as `HomeIcon` and `ClockIcon`; type-only imports are exempt. Catalog imports and re-exports are not allowed.
- Use Tailwind CSS utilities and module-level `tv()` recipes for long or conditional styles.
  See [component style](docs/agents/react.md#component-style) and [Tailwind CSS v3](https://v3.tailwindcss.com/docs/utility-first).
  This project pins Tailwind Variants 0.3.1 with Tailwind CSS 3; the current [Variants docs](https://www.tailwind-variants.org/llms.txt) describe v4.
- Keep remote data, loading states, and errors in `@tanstack/react-query`, not mirrored local state or fetching effects.
  Load package-shipped guidance through [Intent](AGENTS.md#intent-skills) when available.
  See the [React Query docs](https://tanstack.com/query/latest/docs/framework/react/overview) and [project state guidance](docs/agents/react.md#choose-the-state-owner).
- Validate server boundary data with Zod schemas and use schema-backed Better Fetch for upstream HTTP.
  TV data reads use Hono RPC inferred from chained server routes, not Better Fetch, Zod, or generated TMDB schemas.
  Keep TV-only feature previews hardcoded in UI code, without mocked HTTP requests.
  Infer request and response types from schemas instead of asserting unvalidated data.
  Use Better Fetch's native fetch support and timeouts, not a custom transport.
  See [Zod](https://zod.dev/llms.txt) and [Better Fetch](https://better-fetch.vercel.app/docs).
- Use [Orval](https://orval.dev/llms.txt) for TMDB schema generation.
  Keep its configuration and generation scripts under `packages/tooling/src/media-api/`.
  Generate one Zod schema file per OpenAPI version under `packages/contracts/src/tmdb/`, with Better Fetch registrations for consumed operations.
  Shared app-owned wire contracts also belong in `packages/contracts/`.
  Consult the [TMDB v3 docs](https://developer.themoviedb.org/llms.txt) and [TMDB v4 docs](https://developer.themoviedb.org/v4/llms.txt) for authentication and endpoint behavior.
  Use the full [v3 OpenAPI document](https://developer.themoviedb.org/v3/openapi/tmdb-api.json) and [v4 OpenAPI document](https://developer.themoviedb.org/v4/openapi/tmdb-api.json) for generation coverage; the documentation indexes are incomplete.
- Keep feature internals private and shared UI independent of features.
  Import across features through `main.ts` or `schemas.ts`, not generic barrels.
  Keep browser, app server, native, and tooling runtimes separate.
  See [module and runtime boundaries](#module-and-runtime-boundaries).
- Use Bun for dependencies, scripts, builds, and isolated tests; Bun does not run on the TV.
  Keep tests beside the code they exercise.
  See [Bun](https://bun.com/llms.txt) and [development commands](README.md#development).
- Use strict TypeScript and interfaces for object shapes; avoid `any`, unsafe assertions, and unhandled promises.
  Let Oxfmt and Oxlint enforce formatting and lint rules.
  Run `bun run quality` before delivering code changes.
  For Markdown-only changes, check formatting and whitespace instead; do not run the quality suite.
  Test app rules and user behavior, not frameworks, dependency configuration, generated schemas, or tooling internals.
  See [Oxc](https://oxc.rs/llms.txt) and [TypeScript presets](packages/tsconfig/base.json).

## Module and runtime boundaries

`apps/tv/src/modules/` and `apps/server/src/modules/` own their feature and capability internals.
Only these application modules use the named interface-object convention.
Entrypoints, bootstrap and environment files use ordinary exports; generic helpers belong in `src/lib/`.
Cross-module imports use `main.ts` or `schemas.ts`. Browser components stay independent of features and host code.
Only `packages/contracts` exports shared pure schemas. Import internal packages through their declared exports and `workspace:*` dependencies.
Browser code may import only types from `@homescreen/server/rpc`; use `hono/client`, never Hono's server runtime.
Wire contracts cannot depend on apps, host runtimes, or upstream-only schemas.
Existing upstream registrations may use their own generated schemas until the server owns those files.
The TV imports wire contracts from public package exports, not relative paths or upstream-only schemas.
The local import boundary check follows literal imports and re-exports, including type-only ones; it does not prove bundle isolation.
See [ADR-0002](docs/adr/0002-use-oxlint-and-oxfmt.md) for the lint policy.
Each workspace keeps its own file selections in local TypeScript configs; shared presets contain compiler options only.

### Effect service entries

Declare and export one `Context.Service` class from the service module's `main.ts`.
Put Layers and `Context.Reference` settings on the class.
Re-export only the schemas and tagged errors that callers need, by name from `./schemas.ts` and `./errors.ts`.
Do not use either file as a separate public entry.

Effect TSGo checks service IDs with `deterministicKeys` and method requirements with `leakingRequirements`.
Oxlint checks the entry shape under `apps/server/src/modules/` and `apps/tv/src/modules/`.
It recognizes top-level class declarations that extend a direct Effect `Context.Service` call, including import aliases.
It also rejects direct exports of `Context.Service` keys and service class expressions, including exports through a named local binding.
It does not follow assignments or infer service types from wrapper functions or re-exports.
Type-only exports are allowed, and plain features and unmigrated modules keep their existing entry shape.
Test and browser probe files are outside this check.
Generated `*.generated.ts` files are exempt because generators own their exports.
