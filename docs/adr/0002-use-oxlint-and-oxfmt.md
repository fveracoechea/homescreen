# ADR-0002: Use Oxlint and Oxfmt

## Status

Accepted - 2026-11-15.
Amended 2026-11-22: Allow explicitly selected spacing rules through upstream lint plugins.
Amended 2026-12-01: Allow tested local Oxlint rules for architecture boundaries that stock rules cannot express.

## Context

The project needed correctness checks for native Preact, Query, and Bun tests.
Aggregate presets introduced unrelated style rules and runtime assumptions.

## Decision

Use Oxlint with explicitly selected correctness rules and Oxfmt as the sole formatter.
Use upstream lint plugins for explicitly selected spacing rules that Oxfmt cannot enforce.
Use upstream Query and Jest plugins where needed for Query and Bun-test rules.
Use stock import restrictions for fixed bans.
Use small, tested local Oxlint rules when a boundary depends on the importer's role or how it uses a dependency.
Keep Oxlint as the sole lint engine.

## Alternatives considered

A second lint engine and repository-specific probes would add maintenance without application functionality.

Related: ADR-0001 defines runtime checks.
