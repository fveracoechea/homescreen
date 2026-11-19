# ADR-0005: Share strict status schemas over bounded HTTP

## Status

Accepted. Recorded 2026-11-15 from the existing HTTP-contract documentation. Amended 2026-11-17: retain GET defaults with the synthetic action exception in ADR-0006. Amended 2026-11-18: infer browser app-server calls through Hono RPC while retaining boundary validation.

## Context

The companion needed a status read without exposing household entity selection or upstream credentials.
Host and browser consumers needed one wire contract without sharing server implementations.
Retries, redirects, unbounded bodies, and detailed errors could expand resource use or disclose configuration.

## Decision

Expose one read-only public slot mapped to an explicitly allowed upstream entity; fail closed without that mapping.
Separate availability from state so unavailable output never claims a successful physical observation.
Share strict pure Zod schemas and infer upstream Better Fetch types from them, rejecting unknown fields and caller overrides.
Infer browser app-server calls from the actual Hono routes through Hono RPC, rather than maintaining a second fetch schema.
RPC inference does not replace runtime response validation or bounded browser transport.
Keep feature contracts separate from transport and return sanitized failures.
Permit only GET by default at the configured HTTPS origin, with numeric loopback HTTP reserved for fixtures.
ADR-0006 permits an explicit fixed synthetic action exception without expanding read consumers' transport authority.
Preserve TLS verification, bound total time and body time, count decompressed bytes, and compose external cancellation.
Disable automatic retries, redirects, and environment-proxy forwarding.

## Consequences

Browser consumers share schemas but need browser-compatible transport and CSP verification.
Generic transport consumers still own response-schema validation.
Host wire tests do not establish deployed authentication or device trust provisioning.

## Alternatives considered

A generic proxy would let callers select operations beyond the allowed read.
Static types, Content-Length checks, and header-only deadlines would not validate external data or bound expanded and stalled bodies.

Related: ADR-0006 secures admission; ADR-0007 consumes the contract in the browser.
