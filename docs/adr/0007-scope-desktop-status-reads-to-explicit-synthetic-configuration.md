# ADR-0007: Scope desktop status reads to explicit synthetic configuration

## Status

Accepted. Recorded 2026-11-15 from the existing desktop-status documentation.

## Context

The preview needed authenticated companion reads without production provisioning or household dependencies.
Configuration changes could leave requests or cached status tied to obsolete credentials.
Router callbacks omitted initial and search-only transitions, so they could not own the lifecycle alone.

## Decision

Leave the ordinary app unconfigured; only isolated fixtures supply ephemeral synthetic loopback configuration.
Use an explicit scope to own requests, credential-free cache identity, cancellation, prefetch, and disposal.
Let Query own remote state, deduplicate reads, reuse fresh results, and refresh stale results on eligible returns.
Combine router callbacks with location and visibility subscriptions; cancel abandoned reads and retain failures until explicit refresh.
Disable automatic retries and ambient focus/reconnect refresh.
Import only pure shared schemas, configure Zod for CSP-safe evaluation, and use browser-native bounded transport without caller overrides.
Describe results as synthetic entity status, never physical activity or action confirmation.

## Consequences

Configuration replacement requires coordinated scope replacement and disposal.
Browser transport remains separate from host transport; real-browser tests must verify CORS, CSP, TLS, visibility, and navigation.
This introduces no credential persistence, discovery, polling, actions, helper controls, or production endpoints.

## Alternatives considered

Configuring the ordinary bootstrap would introduce network behavior before provisioning approval.
A local request state machine would duplicate Query; router callbacks alone missed lifecycle transitions.

Related: ADR-0004 defines the desktop shell; ADR-0005 supplies schemas; ADR-0006 secures the synthetic companion.
