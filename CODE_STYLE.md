# Code style

Pick the guidance for your task and check the owning workspace manifest and root catalog before applying upstream examples.

## Pick the task

- Components, hooks, state, or routing: Read [React guidance](docs/agents/react.md).
- TV data: Keep remote state in Query and call `MediaApi` from Query callbacks. Keep TV-only previews hardcoded in the UI.
- Icons: Import `lucide-react` values by name with a local `Icon` suffix, such as `HomeIcon`. Skip icon catalogs and re-exports.
- Styling: Follow [component style](docs/agents/react.md#component-style). Tailwind CSS 3 pairs with Tailwind Variants 0.3.
- Effect: Read `node_modules/effect/AGENTS.md` and its `ai-docs/` in the importing workspace before writing Effect code.
- RPC and HTTP: Validate shared RPC contracts and upstream `HttpClient` responses with Effect schemas. Infer types from those schemas.
- App server: Use `Config` for startup settings and secrets, and `HttpRouter` and Effect RPC over JSON HTTP for operations.
- Upstream schemas: Use Orval for consumed TMDB and Open-Meteo operations. Keep pinned inputs and scripts in `packages/tooling/`.
  Generate schemas into the consuming server module. See [ADR-0010](docs/adr/0010-share-effect-rpc-media-contracts.md) for app-owned contracts.
- TypeScript: Use interfaces for object shapes. Keep file selections in workspace configs and compiler options in [shared presets](packages/tsconfig/base.json).
- Tests: Keep tests beside the code they exercise. Test app rules and user behavior through their normal entry points.

## Module and runtime boundaries

- Use the named interface-object convention for feature and capability modules under `apps/tv/src/modules/` and `apps/server/src/modules/`.
  Use ordinary exports for entrypoints, bootstrap, and environment files; put generic helpers in `src/lib/`.
- Import across features through `main.ts` or `schemas.ts`. Keep shared UI independent of features and host code.
- Import internal packages through their declared exports and `workspace:*` dependencies.
- Put shared wire schemas in `packages/contracts`. Keep them independent of apps, host runtimes, and upstream schemas.
- Use public contract exports in the TV, including for types; server and native code belong in their own runtimes. Bun does not run on the TV.
- Treat the import boundary check as a check of literal imports and re-exports, including types. Verify bundle isolation separately when needed.
  See [ADR-0002](docs/adr/0002-use-oxlint-and-oxfmt.md) for the lint policy.

### Effect service entries

Export one `Context.Service` class from the module's `main.ts`. Put Layers and `Context.Reference` settings on the class.
Re-export caller-facing schemas and tagged errors by name from `main.ts`; keep `schemas.ts` and `errors.ts` internal to the service.

## Intent skills

Run `bun --no-env-file run intent list` from the root. Load the most specific match with
`bun --no-env-file run intent load <package>#<skill>` and read its guidance before editing.
An empty list is valid. Report unavailable Intent or missing relevant skills and continue with the available guidance.
To look up APIs, see [TanStack CLI](https://tanstack.com/cli/latest) for `search-docs`, and check examples against the installed version.

## Verification

- For Markdown-only changes, check formatting and whitespace. Run `operator code-style` when changing this guide.
- For other changes, run `bun run verify`. Run `bun run quality` for code and dependency changes.
- For targeted feedback, run `bun --no-env-file run lint --format=agent <changed-files>` and the
  [per-project typecheck](README.md#typescript-editor-diagnostics).
- For behavior changes, run `bun run test <test-file>`. See [development commands](README.md#development) for the build and preview workflow.

## Upstream references

- [Bun APIs](https://bun.com/llms.txt), [check](https://bun.com/docs/runtime/check.md), [test](https://bun.com/docs/test.md),
  [lint](https://bun.com/docs/lint.md), and [format](https://bun.com/docs/format.md).
- [React](https://react.dev/reference/react), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview),
  [Tailwind CSS 3](https://v3.tailwindcss.com/docs/utility-first), [Orval](https://orval.dev/llms.txt), and [Oxc](https://oxc.rs/llms.txt).
