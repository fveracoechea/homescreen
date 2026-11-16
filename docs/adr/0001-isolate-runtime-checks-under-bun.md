# ADR-0001: Isolate runtime checks under Bun

## Status

Accepted. Recorded 2026-11-15 from the existing quality documentation.

## Context

The browser, companion, TV controller, and development tools had different runtime capabilities.
A shared type environment could accept APIs unavailable on the target runtime.
Local and CI checks needed to produce the same result without hiding missing implementations.

## Decision

Use Bun for dependencies, tooling, and isolated TypeScript tests, with exact pins and frozen installs.
Check each populated runtime separately under strict TypeScript settings.
Enforce module ownership and runtime direction through import-graph checks; allow only pure public schemas across application runtimes.
CI runs the same quality command as local development, with missing tools and empty tests treated as failures.

## Consequences

Bun coverage does not establish browser, native-C, or physical-device behavior.
Browser artifacts need separate verification because source checks cannot prove bundle safety.

## Alternatives considered

One ambient environment would simplify configuration but permit unavailable APIs.
Placeholder programs and successful empty checks would conceal missing verification.

Related: ADR-0002 selects lint engines; ADR-0003 adds mutation checks; ADR-0004 adds browser verification.
