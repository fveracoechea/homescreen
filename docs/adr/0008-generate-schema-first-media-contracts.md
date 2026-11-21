# ADR-0008: Generate schema-first media contracts

## Status

Accepted - 2026-11-16. Decided in #29 and #30.

## Context

Third-party media contracts had incomplete guarantees and inconsistent defaults.
Independent response interfaces would hide differences between runtime validation and caller types.
The server needed validated upstream reads without a second handwritten TMDB contract.

## Decision

Generate Zod contracts with Orval from pinned OpenAPI inputs and infer Better Fetch types from those schemas.
Apply necessary corrections for known upstream schema inaccuracies before generation.
Do not infer guarantees from examples or synthesize missing response values.
Validate known response fields while accepting unrelated additions.
Keep TMDB execution and generated schemas on the server.
The TV app uses inferred Hono RPC requests and responses, with no Better Fetch or Zod runtime.
UI-only features use hardcoded local data rather than simulated upstream requests.
Query policy stays in handwritten feature data sources.

## Consequences

Use a small Orval configuration with one schema output per OpenAPI version and generated Better Fetch registrations for consumed operations.
Source-faithful optional fields remain optional until evidence supports a correction.
Unsupported operations stay unavailable rather than becoming unchecked requests.
Complete schema emission does not establish executable or live-verified support.

## Alternatives considered

Handwritten DTOs would create a second contract.
Generated hooks would transfer feature cache policy into the generator.
