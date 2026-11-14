# Undeployed synthetic status companion

This preparation implements one authenticated status read on loopback.
It does not deploy a service, select household entities, or establish TV/browser certificate trust.
Issues #4 and #5 remain unaccepted prerequisites for the complete #12 story.
There is no action endpoint, recommendation feed, pairing, startup helper, or dashboard dependency here.

## Request ownership

`Companion.start` validates configuration before opening listeners.
`Access` owns credential checks, rotation, origin admission, the fixed route, and ingress policy.
`HomeStatus` resolves only `primary` to its configured synthetic entity.
Its private Better Fetch client validates the upstream response with Zod.
The public response uses the pure schema from the parent HTTP-contract PR.

Only `GET /status/primary` can read status.
No caller can provide an upstream URL, entity, action, service, or query parameter.
Invalid admission makes no upstream request.
Credentials never appear in a response diagnostic.
Upstream failures return `{ "availability": "unavailable" }`, without the upstream body, headers, or validation error.
An unavailable result is not a successful physical observation.
The service emits no per-request logs and only a fixed startup failure diagnostic.

## Configuration and local execution

Run `bun companion/src/main.ts` with `COMPANION_CONFIG` containing a JSON configuration object.
An absent, malformed, or oversized value fails startup.
Host preparation requires the pre-existing approved temporary directory `/tmp/opencode`.
No default address, credential, TLS key, or entity exists.
Environment JSON is limited to 65,536 characters.
Do not put real configuration in a shell command, Git, test output, or uploaded artifacts.

Configuration fields are:

| Field                                 | Meaning                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------ |
| `hostname`                            | Exactly `127.0.0.1`; no LAN bind exists in this preparation                                |
| `port`                                | Explicit integer, `0` for a synthetic fixture's assigned port                              |
| `ingressMs`, `socketMs`               | Optional admission/lifetime deadlines; see the ingress budgets below                       |
| `tls.key`, `tls.cert`                 | PEM contents for a matching private key and certificate                                    |
| `credentials`                         | One to sixteen unique `{ id, sha256 }` records                                             |
| `origins`                             | Explicit canonical HTTPS origins, loopback HTTP development origins, or the literal `null` |
| `entities.primary`                    | A synthetic `sensor.synthetic_...` identifier only                                         |
| `upstream.origin`                     | Explicit canonical HTTPS origin, or numeric loopback HTTP for synthetic fixtures           |
| `upstream.token`                      | Server-only synthetic base64url credential, 32 to 256 characters                           |
| `upstream.ca`                         | Optional explicit PEM trust; verification stays enabled                                    |
| `upstream.totalMs`, `upstream.bodyMs` | Total/body deadlines, default 1,000/500 ms and maximum 5,000/2,000 ms                      |

All objects reject unknown fields.
The upstream address excludes credentials, paths, queries, and fragments.
HTTP LAN upstreams fail configuration validation.
HTTP loopback is a fixture exception, not a production credential-transport recommendation.
Real HA credentials and actual response formats require separate owner-approved integration work.

## Provisioning, rotation, and revocation design

No provisioning operation runs in this PR.
Before deployment, the owner must approve an address, certificate authority, private-key storage, device credential storage, and delivery channel.
Provision a distinct random secret with at least 32 bytes of entropy per device.
Encode it with base64url and provision the token as `<id>.<secret>` through that approved channel.
Store only its SHA-256 digest in the companion's client credential records.
Requests use `Authorization: Bearer <id>.<secret>` over verified TLS.
Hash comparison uses a constant-time byte comparison after identifier lookup.
The identifiers are not secrets.

`replaceCredentials` atomically replaces the validated in-memory allowlist.
It is a host API, not an HTTP administration endpoint.
An invalid replacement keeps the previous allowlist.
To rotate, add a new identifier/digest, provision the new credential, verify it, then remove the old record.
To revoke, replace the allowlist without that identifier and update the persistent startup configuration before restart.
Stopping the service revokes all access; this API requires at least one configured record.
Revocation prevents future admissions, but does not cancel a previously authenticated in-flight read.
No password login, credential discovery, or fallback authentication exists.

## Origins and trust

Origin policy is not authentication.
A missing Origin still requires a credential.
An allowed `Origin: null` still requires a credential and does not identify a packaged application.
Disallowed origins fail before upstream access.
The response echoes only a configured origin and includes `Vary: Origin` and `Cache-Control: no-store`.
It never enables wildcard origins or credentialed cookie CORS.

An unauthenticated OPTIONS preflight can only permit the fixed GET route and Authorization header for an allowed origin.
It returns no status data and causes no upstream request.
GET requests still authenticate independently.
Browser enforcement, opaque packaged origins, preflight behavior, and device certificate installation remain untested.

The client must verify the configured address against a trusted certificate.
Fixtures generate disposable synthetic certificates and explicitly trust them, without disabling certificate verification.
An untrusted certificate causes a rejection, never an HTTP downgrade.
The server's address is explicitly provisioned, not discovered through an unauthenticated broadcast or redirected request.

## Budgets and offline behavior

Request bodies are forbidden, including declared nonzero lengths and transfer encoding.
The application limits headers to 4,096 characters and request URLs to 512 characters.
The TLS HTTP parser also limits wire headers to 4,096 bytes.
Connections close after one response; keep-alive is not supported.
Only one bounded upstream request occurs per accepted read, without automatic HTTP retries.
Upstream success/error bodies have 2,048/512-byte limits.
The parent HTTP capability composes external cancellation with simultaneous total and body deadlines.
Client disconnection cancels its in-flight upstream operation.

An unreachable, invalid, oversized, slow, or untrusted upstream produces an unavailable result.
No local action is queued or replayed.
Future clients must keep launcher/helper recovery independent of this read and cancel hidden or abandoned requests.
This preparation does not implement polling, caching, reconnect refresh, deployment health checks, or packaged client integration.

## Ingress runtime evidence

On Bun 1.4.4, `Bun.serve({ idleTimeout: 1 })` did not close a partial TLS HTTP header within 2.5 seconds.
The Bun `node:https` compatibility listener passed an explicit post-handshake header deadline.
Its native handshake timeout did not close an incomplete handshake in the same probe.
The current implementation therefore guards the configured port with a TCP tunnel that carries TLS bytes unchanged.
It limits encrypted client input to 16 KiB and handshake plus header admission to the configured `ingressMs` deadline.
That deadline defaults to 250 ms and accepts 25 to 1,000 ms; synthetic tests use 50 ms.
The independent `socketMs` deadline bounds the total lifetime and defaults to six seconds.
It accepts 100 to 6,000 ms; synthetic tests use 200 ms.
The service closes owned sockets on shutdown.
The service admits at most eight concurrent connections.
Each connection has its own internal TLS listener on a unique Unix socket, not an internal TCP port.
Per-connection closures correlate admission and cleanup without matching unordered TLS handshakes.
The service creates its own private temporary directory with mode 0700 and socket files with mode 0600.
Shutdown removes only these owned sockets and their directory.
These permissions exclude other OS accounts, but do not isolate malicious code running as the same account.
TLS keys, environment configuration, and process memory also require that account's protection.
The budgets are explicit preparation limits, not measured production or C3 performance budgets.

The initial loopback-only tunnel prototype left its internal TLS port reachable to local clients.
It was replaced with the private Unix endpoint before delivery.
Both the failed native handshake probe and this rejected TCP endpoint design remain recorded in the assignment evidence.

Tests use real internal modules, real loopback HTTP/TLS sockets, and the parent PR's actual inferred status client.
They cover zero-upstream denials, configured origins, rotation/revocation, malformed upstream data, unavailable upstreams, and fixed error diagnostics.
Tests clean their own sockets, timers, subprocesses, and generated fixture private keys.
No production credential, HA/TMDB service, TV, browser, native helper, or external deployment is used.
