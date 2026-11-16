# ADR-0004: Build the desktop preview for fixed-file loading

## Status

Accepted. Recorded 2026-11-15 from the existing desktop-preview documentation. Amended 2026-11-16: permit named Suspense for section-level remote reads.

## Context

The project needed a desktop preview before TV compatibility was established.
Chromium rejected Bun's module-script HTML output under fixed-file loading.
Competing suspended routes also produced blank or obsolete content in controlled probes.

## Decision

Use Bun's classic-script bundle and Tailwind's CLI with native Preact, Preact Query, and preact-iso.
Keep Tailwind on its older compatible major until the TV CSS target is verified.
Allow only named useSyncExternalStore for external subscriptions and named Suspense for section-level remote reads from Preact compat.
Keep loading and failure containment within the remote-data section, not around independent launcher content.
Transport logical URLs through the entry document's query parameter while preact-iso owns matching; keep product routes eager.
Run browser checks in owned processes with disposable profiles, private session buses, and isolated certificate trust.
Keep sandboxing and certificate verification enabled, with a pinned Nix tool environment as the local reference.

## Consequences

The preview has no HMR or separately fetched JavaScript chunks.
Browser tests need system tools and bounded cleanup; hosted CI browser results remain separate from local Chromium evidence.
Desktop success does not establish TV packaging, launch, physical Back, or engine compatibility.

## Alternatives considered

Module-script output failed fixed-file loading; Vite added another build system without a demonstrated need.
A custom matcher would duplicate preact-iso, while lazy product routes would accept the observed suspension failures.
Personal profiles and security bypasses would invalidate isolated browser evidence.

Related: ADR-0001 requires runtime checks; ADR-0003 separates mutation evidence; ADR-0007 adds synthetic status reads.
