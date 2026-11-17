# ADR-0008: Generate schema-first media contracts

## Status

Accepted - 2026-11-16. Decided in #29 and #30.

## Context

Third-party media contracts had incomplete guarantees and inconsistent defaults.
Independent response interfaces would hide differences between runtime validation and caller types.
Components needed resource reads without learning transport controls or cache identity.

## Decision

Generate Zod contracts with Orval from pinned OpenAPI inputs and infer Better Fetch types from those schemas.
Apply evidenced contract corrections separately with checks against their original values.
Do not infer guarantees from examples or synthesize missing response values.
Validate known response fields while accepting unrelated additions, unlike the strict owned status protocol in ADR-0005.
Keep HTTP execution restricted to the media capability and query policy in handwritten feature data sources.
Each data-source read takes one required input object and preserves optional selector inference over the validated cache value.
This mock-first contract does not authorize direct-browser production credentials or third-party traffic.

## Consequences

Orval integration, naming, provenance, and generated drift require executable maintenance checks.
Source-faithful optional fields remain optional until evidence supports a correction.
Unsupported operations stay unavailable rather than becoming unchecked requests.
Complete schema emission does not establish executable or live-verified support.
Inventory checks must reconcile unique source identities, emitted artifacts, quarantine reasons, and actual public registrations.
Retained-contract comparisons need equivalent observable consumers; an unconfigured bootstrap cannot measure active contract cost.

## Alternatives considered

Handwritten DTOs would create a second contract.
Generated hooks would transfer feature cache policy into the generator.

Related: ADR-0005 defines strict owned wire contracts; ADR-0009 defines mock HTTP execution.
