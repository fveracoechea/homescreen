# ADR-0001: Isolate runtime checks under Bun

## Status

Accepted. Recorded 2026-11-15 from the existing quality documentation. Amended 2026-11-17: permit explicit same-host public capability reuse. Amended 2026-11-18: permit type-only inferred Hono RPC contracts across runtimes.

## Context

The browser, companion, TV controller, and development tools had different runtime capabilities.
A shared type environment could accept APIs unavailable on the target runtime.
Local and CI checks needed to produce the same result without hiding missing implementations.

## Decision

Use Bun for dependencies, tooling, and isolated TypeScript tests, with exact pins and frozen installs.
Check each populated runtime separately under strict TypeScript settings.
Enforce module ownership and runtime direction through import-graph checks; allow only pure public schemas and type-only inferred Hono RPC contracts across browser and host runtimes.
RPC contracts share route types, never host runtime implementations or ambient capabilities.
Permit explicit public capability reuse between host source roots that execute in the same Bun process, because duplicating security policy creates drift.
Keep private collaborators and browser implementations outside this exception.
CI runs the same quality command as local development, with missing tools and empty tests treated as failures.

## Consequences

Bun coverage does not establish browser, native-C, or physical-device behavior.
Browser artifacts need separate verification because source checks cannot prove bundle safety.

## Alternatives considered

One ambient environment would simplify configuration but permit unavailable APIs.
Placeholder programs and successful empty checks would conceal missing verification.
Treating host source roots as separate execution environments would force duplicate admission and transport policy without isolating their execution.

Related: ADR-0002 selects lint engines; ADR-0003 adds mutation checks; ADR-0004 adds browser verification.
