# ADR-0001: Isolate runtime checks under Bun

## Status

Accepted - 2026-11-15. Amended 2026-12-01: Share Effect RPC contracts across runtimes.

## Context

The browser, media server, TV controller, and development tools had different runtime capabilities.
A shared type environment could accept APIs unavailable on the target runtime.
Local and CI checks needed to produce the same result without hiding missing implementations.

## Decision

Use Bun for dependencies, tooling, and isolated TypeScript tests, with exact pins and frozen installs.
Check each populated runtime separately under strict TypeScript settings.
Share pure public Effect Schema and RPC definitions across browser and server runtimes.
Neither app imports the other's runtime, host capabilities, or generated upstream schemas.
During migration, retained GET routes can still share type-only Hono declarations.
CI runs the same quality command as local development, with missing tools and empty tests treated as failures.

## Consequences

Bun coverage does not establish browser, native-C, or physical-device behavior.
Browser artifacts need separate verification because source checks cannot prove bundle safety.

## Alternatives considered

One ambient environment would simplify configuration but permit unavailable APIs.
Placeholder programs and successful empty checks would conceal missing verification.
Treating host source roots as separate execution environments would force duplicate admission and transport policy without isolating their execution.

Related: ADR-0002 selects lint and formatting tools; ADR-0004 adds browser verification; ADR-0010 defines the media contract.
