# ADR-0004: Build the desktop preview for fixed-file loading

## Status

Accepted - 2026-11-15. Amended 2026-12-01 in #81: use Vite for the TV build and local development.

## Context

The project needed a desktop preview before TV compatibility was established.
Chromium rejected Bun's module-script HTML output under fixed-file loading.
Competing suspended routes also produced blank or obsolete content in controlled probes.

## Decision

Use Vite for the TV build and development server so the build can change independently of the planned renderer and router migration.
Target Chrome 94 and ship one classic script with no separately fetched script chunks for fixed-file loading.
Keep native Preact, Preact Query, and preact-iso until their own migration.
Run Tailwind through Vite's PostCSS pipeline for both development and packaged builds.
Keep Tailwind on its older compatible major until the TV CSS target is verified.
Keep the Bun API server, the same-origin development media proxy, and the Bun test runner.
Allow only named useSyncExternalStore for external subscriptions and named Suspense for section-level remote reads from Preact compat.
Keep loading and failure containment within the remote-data section, not around independent launcher content.
Transport logical URLs through the entry document's query parameter while preact-iso owns matching; keep product routes eager.
Run application browser checks in owned processes with disposable profiles and private session buses.
Keep sandboxing and certificate verification enabled, with a pinned Nix tool environment as the local reference.

## Consequences

The development server can serve modules over HTTP. The packaged entry document remains a standalone file.
Browser tests need system tools and bounded cleanup; hosted CI browser results remain separate from local Chromium evidence.
Desktop success does not establish TV packaging, launch, physical Back, or engine compatibility.

## Alternatives considered

Vite's default module-script output cannot replace the classic script because Chromium blocks module scripts under fixed-file loading.
A custom matcher would duplicate preact-iso, while lazy product routes would accept the observed suspension failures.
Personal profiles and security bypasses would invalidate isolated browser evidence.

Related: ADR-0001 requires runtime checks.
