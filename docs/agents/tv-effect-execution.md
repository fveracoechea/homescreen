# TV Effect execution

In `apps/tv/src/components/` and TV `ui/` directories, import only `Data`, `Equal`, `Match`, and `Result` as values from `effect`.
Named imports from `effect` and imports from the four helper subpaths, such as `effect/Match`, are allowed.
Use `import type` or an inline `type` specifier for other Effect imports that supply types.

Construct the single TV `ManagedRuntime` at module scope in `apps/tv/src/runtime.ts`.
Outside the runtime entry, run effects inside an inline `queryFn` or `mutationFn` in an approved Query option file.
The allowlist in `packages/tooling/src/lint/tv-effect-plugin.ts` names the launcher checks, media catalog, and weather option files.
Add a path to that list when a new Query option file needs to run an effect.

Use exhaustive `Match` instead of `$match`. Use JSON RPC bodies, not streaming uploads.
Chromium 94 lacks `AbortSignal.any` and `URL.canParse`. Do not use `Schema.URLFromString`, which calls `URL.canParse`.

Oxlint checks syntax and local bindings.
It recognizes named and namespace import aliases, simple `const` aliases, and literal member names and module sources.
It does not follow values through function calls or across modules, resolve computed paths, or prove that Query invokes a callback.
It checks for at most one recognized `ManagedRuntime.make` call at module scope.
It cannot prove how many instances the app creates at runtime.
