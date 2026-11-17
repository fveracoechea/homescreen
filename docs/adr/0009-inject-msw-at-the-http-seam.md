# ADR-0009: Inject MSW at the HTTP seam

## Status

Accepted - 2026-11-16. Decided in #29 and #30.

## Context

Media development needed reproducible responses without credentials or live services.
Bun interception and browser service workers did not provide a shared fixed-file execution model.
Private-module mocks would bypass validation and Query behavior.

## Decision

Use deterministic MSW handlers through an injected getResponse-backed fetch implementation in explicit developer and test scenarios.
Reject unmatched requests without a live-fetch fallback.
Keep Better Fetch, generated Zod validation, Query, and feature implementations real.
Leave ordinary application entry points unconfigured and exclude MSW from their dependency graphs.
Do not require service workers, Node interception, or relaxed file-origin security.

## Consequences

Mock evidence establishes application behavior, not sockets, TLS, CORS, upstream availability, or physical TV compatibility.
Fixtures must model valid contracts deliberately; malformed scenarios remain explicitly malformed.
Production checks must inspect the ordinary entry graph separately from intentional tooling-only schema-retention comparisons.
Fail-closed mock scenarios and an unconfigured production bootstrap establish different properties; neither establishes upstream acceptance.

## Alternatives considered

Private implementation mocks would miss integration failures.
Mandatory service workers would change the fixed-file delivery contract.
Node interception alone would assume behavior not established for Bun fetch.

Related: ADR-0008 defines schema-first reads; ADR-0004 preserves fixed-file delivery.
