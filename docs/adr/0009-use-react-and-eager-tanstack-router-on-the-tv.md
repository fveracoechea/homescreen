# ADR-0009: Use React and eager TanStack Router on the TV

## Status

Accepted - 2026-12-01. Decided in #83. Amended 2026-12-26: enable React Compiler for the TV (#143).

## Context

The TV used native Preact and preact-iso. The planned Effect stack and the team's TanStack guidance target React. Earlier browser probes showed that competing suspended routes could leave blank or obsolete content. Chromium also rejected module scripts when loading the packaged entry document directly.

Populated Explore screens repeated work during pagination and search. Compiler inference offered automatic memoization, but a larger script could cost time at launch on the TV.

## Decision

Use React 19 and the native React adapters for TanStack and Lucide. Do not use a renderer shim. Keep Bun and happy-dom for DOM tests.

Enable the stable React Compiler in infer mode for both the TV preview and package. Compare launch and populated-screen updates against an uncompiled build. Narrow compilation if it exceeds the launch or script constraints.

Use eager, file-based TanStack Router routes with validation at their URL boundaries. Disable route code splitting. Use Router with browser history adapted to carry logical URLs in the entry document's query. Opening a link or reloading a screen must keep the entry filename.

Use React's `useSyncExternalStore` for external subscriptions and named `Suspense` for section-level remote reads. Keep launcher content independent of remote loading and failure. The renderer and router change does not change the data transport.

Keep Vite and Tailwind through PostCSS for development and packaging, and keep the same-origin development media proxy. Package a Chrome 94 classic script with no separately fetched script chunks. Keep the entry script within 256 KiB at gzip level 9 and measure its raw size as well because the TV loads it locally. Keep browser checks in owned processes with disposable profiles and private session buses, with sandboxing and certificate verification enabled.

## Consequences

Route transitions do not depend on a second script download from the packaged app. The compiler adds build work and can increase entry script size. Desktop browser checks do not establish TV engine compatibility, native launch behavior, or physical Back behavior.

## Alternatives considered

Keeping Preact with a compatibility layer would retain two renderer contracts. Lazy routes would reintroduce the suspension failures observed in the preview. Vite's default module output cannot load the packaged entry directly.

Leaving the compiler disabled avoids transform and script costs but forgoes automatic memoization of eligible components and hooks. The native compiler is still experimental.

Related: ADR-0004 records the original fixed-file constraints. ADR-0001 requires runtime checks.
