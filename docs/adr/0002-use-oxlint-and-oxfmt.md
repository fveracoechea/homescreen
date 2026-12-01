# ADR-0002: Use Oxlint and Oxfmt

## Status

Accepted - 2026-11-15.
Amended 2026-11-22: Allow explicitly selected spacing rules through upstream lint plugins.
Amended 2026-12-01: Allow verified Router rules through Oxlint.

## Context

The project needed correctness checks for its renderer, Query, and Bun tests.
Aggregate presets introduced unrelated style rules and runtime assumptions.

## Decision

Use Oxlint with explicitly selected correctness rules and Oxfmt as the sole formatter.
Use upstream lint plugins for explicitly selected spacing rules that Oxfmt cannot enforce.
Use upstream Query and Jest plugins where needed for Query and Bun-test rules.
Use upstream Router rules only after verifying their diagnostics and fixes under Oxlint. Exclude generated routes.
Keep repository conventions in coding standards rather than a custom enforcement framework.

## Alternatives considered

A second lint engine and repository-specific probes would add maintenance without application functionality.

Related: ADR-0001 defines runtime checks.
