# ADR-0002: Use Oxlint with a narrow ESLint fallback

## Status

Accepted. Recorded 2026-11-15 from the existing lint-adoption documentation.

## Context

The project needed correctness checks for native Preact, Query, and Bun tests.
Aggregate presets introduced unrelated style rules or React and Node assumptions.
Oxlint alone could not provide every required typed Query, hook, or Bun-test check.

## Decision

Use Oxlint as the primary linter and Oxfmt as the sole formatter.
Select correctness rules explicitly, with a narrow ESLint fallback for missing checks.
Use the tested JavaScript Jest mapping for Bun because native Jest rules failed real probes.
Reject warnings, unused suppressions, and unsupported hook aliases; verify policy through accepted and rejected command-level probes.

## Consequences

Two lint engines remain necessary, but ESLint does not become a second general policy.
Dependency upgrades need executable probes, not just configuration review.

## Alternatives considered

The aggregate TanStack config disabled correctness and added unselected style rules.
The broad Preact preset assumed globals, polyfills, and browser targets that did not establish TV compatibility.
Operator's complete policy would impose unrelated platform restrictions and its Result-based error model.

Related: ADR-0001 defines the quality command that runs this policy.
