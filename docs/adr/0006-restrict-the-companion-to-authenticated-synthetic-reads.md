# ADR-0006: Restrict the companion to authenticated synthetic reads

## Status

Accepted. Recorded 2026-11-15 from the existing companion-security documentation. Amended 2026-11-17: allow one explicitly configured synthetic local action. Amended 2026-11-18: permit sanitized request metadata logging. Amended 2026-11-19: permit opt-in loopback public TMDB catalog reads with server-only credentials. Amended 2026-11-21: clarify recommendation retirement on credential rotation.

## Context

The companion needed authenticated, bounded ingress before household integration or deployment.
Native timeouts failed partial-header and incomplete-handshake probes.
An internal TCP listener also let local clients bypass outer admission limits.

## Decision

Keep household-control preparation loopback-only and synthetic, with explicit configuration and no default secrets, entities, or TLS material.
Local media browsing may read public TMDB metadata through a separate same-origin loopback development listener with explicitly supplied server credentials.
This read-only catalog grants no account, household-control, LAN deployment, or device-provisioning authority.
Use per-device bearer secrets over verified TLS, stored as digests with constant-time comparison and atomic host-owned rotation.
Treat origin admission separately from authentication, including missing and opaque origins.
Enforce ingress bounds through a byte-preserving TCP tunnel with private per-connection Unix endpoints.
Bound connections, input, request lifetime, and the single upstream submission; reject caller bodies and cancel work on disconnect.
Keep reads read-only by default; permit one explicitly configured synthetic loopback action through a fixed authenticated bodyless POST.
The server alone selects its synthetic entity, service, and parameters because caller-selected operations would expand authority.
Submit at most once per admitted request, without retries, redirects, or proxy forwarding.
An accepted upstream reply confirms request acceptance, not physical state; failure after submission leaves an unknown outcome without rollback.
Return fixed diagnostics or unavailable status without upstream details or queued actions.
Log request methods, paths, statuses and duration through Hono's logger, without query values, credentials, headers or bodies.

## Consequences

Deployment still requires owner-approved addressing, trust, key storage, credential storage, and delivery.
Revocation blocks future admissions, not authenticated in-flight status reads.
Credential rotation also retires recommendation caches and cancels in-flight recommendation reads, so restoring a bearer cannot recover old results.
For actions, revocation also blocks submissions that have not crossed the upstream submission boundary; it cannot undo an existing submission.
Synthetic action configuration grants no household action authority and does not establish physical readiness.
Private socket permissions exclude other OS accounts, not malicious code under the same account.

## Alternatives considered

Native timeouts failed runtime probes; an internal TCP endpoint bypassed admission.
Origin-only authentication, insecure LAN HTTP, and unauthenticated discovery would not establish trusted access.

Related: ADR-0005 defines the status capability; ADR-0007 exercises the synthetic browser consumer.
