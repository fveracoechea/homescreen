# ADR-0006: Restrict the companion to authenticated synthetic reads

## Status

Accepted. Recorded 2026-11-15 from the existing companion-security documentation.

## Context

The companion needed authenticated, bounded ingress before household integration or deployment.
Native timeouts failed partial-header and incomplete-handshake probes.
An internal TCP listener also let local clients bypass outer admission limits.

## Decision

Keep preparation loopback-only and synthetic, with explicit configuration and no default secrets, entities, or TLS material.
Use per-device bearer secrets over verified TLS, stored as digests with constant-time comparison and atomic host-owned rotation.
Treat origin admission separately from authentication, including missing and opaque origins.
Enforce ingress bounds through a byte-preserving TCP tunnel with private per-connection Unix endpoints.
Bound connections, input, request lifetime, and the single upstream read; reject bodies and cancel work on disconnect.
Return fixed diagnostics or unavailable status without upstream details, per-request logs, or queued actions.

## Consequences

Deployment still requires owner-approved addressing, trust, key storage, credential storage, and delivery.
Revocation blocks future admissions, not authenticated in-flight reads.
Private socket permissions exclude other OS accounts, not malicious code under the same account.

## Alternatives considered

Native timeouts failed runtime probes; an internal TCP endpoint bypassed admission.
Origin-only authentication, insecure LAN HTTP, and unauthenticated discovery would not establish trusted access.

Related: ADR-0005 defines the status capability; ADR-0007 exercises the synthetic browser consumer.
