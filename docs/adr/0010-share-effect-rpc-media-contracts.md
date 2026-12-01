# ADR-0010: Share Effect RPC media contracts

## Status

Accepted - 2026-12-01. Decided in #74 and #85. Supersedes ADR-0008.

## Context

The TV received inferred Hono types but could not validate a server response at runtime.
The server used separate libraries for upstream requests, validation, and typed routes.
TMDB's OpenAPI input still needed corrections for fields it described inaccurately.

## Decision

Use shared Effect schemas for media requests, responses, and client-safe tagged errors.
Use Effect RPC over JSON HTTP because Homescreen owns both clients and server and does not need a public API.
Bound POST bodies, reject requests outside the procedure's allowlist, and keep upstream details out of responses and access logs.
Use Orval to generate server-only Effect schemas for consumed operations from pinned, corrected upstream inputs.
Validate known upstream fields, accept unrelated additions, and do not infer required values from examples.
Keep data fetching and recovery policy in Query.

## Consequences

During migration, retain legacy GET routes and their validation until their callers move.
The TV shares wire validation with the server but does not bundle the upstream schemas.

## Alternatives considered

Inferred route types alone do not validate the wire on the TV.
HttpApi is useful if a third party needs this API, but its client costs more bundle space.

Related: ADR-0001 keeps the browser and host runtimes isolated.
