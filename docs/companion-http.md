# Host status-read HTTP contract

This is host-only preparation for #12, not a deployed companion or dashboard integration.
It provides one allowed-status read and a bounded HTTP capability for the next companion slice.
The #4/#5 prerequisites and every native, packaged-browser, deployment, and device acceptance gate remain open.

## Contract

`GET /status/primary` has no query parameters or request body.
`primary` is a fixed public configuration slot, not an upstream entity identifier.
The companion must map that slot to exactly one explicitly configured, allowed upstream entity.
An absent mapping must fail closed; the HTTP client does not select a household entity.

The pure Zod entry is `companion/src/home-status/schemas.ts`.
It exports `statusParams`, `statusQuery`, and `statusOutput`.
Use these schemas to parse incoming requests and outgoing responses at the service boundary.
Do not import the host HTTP implementation into browser or native code.

Responses have one of these shapes:

```json
{ "availability": "available", "state": "on" }
```

```json
{ "availability": "unavailable" }
```

An available state is a nonempty string of at most 256 characters.
An unavailable response carries no state and does not claim a successful physical observation.
Unknown fields, public keys, and query parameters are invalid.
No recommendation, action, arbitrary URL, entity, or service forwarding operation exists.

## Host callers

Import `HomeStatusClient` from `companion/src/home-status/client.ts`.
This feature-owned entry exposes only the strict Better Fetch route and schema-inferred call options/results:

```ts
const read = HomeStatusClient.create({
  origin: "https://configured-companion.example",
  token: provisionedToken,
  ca: configuredCertificateAuthority,
});

const status = await read("@get/status/:key", {
  params: { key: "primary" },
  query: {},
  signal: cancellationSignal,
});
```

The token is an explicit Bearer credential; this module neither reads nor stores credentials.
The client rejects unknown routes at runtime as well as during type checking.
Better Fetch `createSchema`/`createFetch` validate request fields and output through the shared Zod schemas.
Callers cannot override transport, output validation, credentials, retry policy, or the configured origin.
The client constructs fresh options from `params`, `query`, and `signal`; hidden caller properties never reach Better Fetch.
Failures reject with `Error("HTTP request failed")`, without upstream body, status text, URL, token, validation input, or abort reason.
There is no success-shaped error envelope.

Import `Http` from `companion/src/http/main.ts` for feature-independent transport.
`Http.createTransport(config)` supplies the same bounded `customFetchImpl` for the companion's schema-validated upstream read.
That consumer owns its private upstream schema and configured path, and must use `createSchema`/`createFetch` with `throw: true` and `retry: 0`.
The transport only permits GET requests to its configured origin.
It rejects every non-2xx response before Better Fetch can inspect or retry it.
It returns a fully buffered, bounded success response, preserving its status and content type, but no other upstream headers.
The transport alone does not validate JSON; the consuming Better Fetch schema must validate the response.

## Bounds and trust

Both factories accept these transport settings:

| Setting           | Default     | Allowed range      |
| ----------------- | ----------- | ------------------ |
| `totalMs`         | 5000 ms     | 1 to 60000 ms      |
| `bodyMs`          | 2000 ms     | 1 to 60000 ms      |
| `maxSuccessBytes` | 16384 bytes | 1 to 1048576 bytes |
| `maxErrorBytes`   | 4096 bytes  | 1 to 1048576 bytes |

The total deadline starts before fetch and remains active throughout body consumption.
The independent body deadline starts when headers arrive, without resetting the total deadline.
External cancellation composes with both deadlines, including signals carried by `Request` objects.
The byte count uses streamed, decompressed bytes, not `Content-Length`.
Overflow cancels reading before the remaining body completes.
Cleanup clears both timers; stream iteration cancels an overflowing response and releases its reader.
There are no automatic HTTP retries, redirect following, or environment-proxy forwarding.

`origin` must be a canonical HTTPS origin, without path, query, fragment, or credentials.
HTTP is accepted only for numeric loopback fixture origins (`127.0.0.1` and `[::1]`).
`ca` optionally supplies an explicit certificate authority; normal certificate and hostname verification remain enabled.
Tests generate disposable synthetic certificates with OpenSSL and prove both rejection without trust and success with explicit trust.
This is not a TV trust/provisioning design or permission for insecure LAN transport.

## Verification scope

The production baseline is main at `f9024717deae5f1870df612ac5381633767621ed`.
That baseline had no direct Better Fetch or Zod dependency; its lockfile already contained transitive Zod 4.6.7.
This slice tests and pins Better Fetch 1.3.3 and direct Zod 4.6.7 on Bun 1.4.4.
Preact 11.2.0, Preact Query 5.107.1, browser targets, and runtime boundaries remain unchanged.
The pure schemas do not change Zod's process-wide configuration.
A later CSP-constrained browser entry must configure Zod's `jitless` mode before importing schemas, as the desktop investigation requires.
This host slice does not establish packaged-browser CSP acceptance.

The agreed test seams are the pure wire schemas and the real public HTTP capability against loopback fixtures.
The status client owns its feature contract; generic `Http` has no home-status imports or route policy.
Tests cover valid/unavailable reads, invalid requests/output, unknown routes, exact inferred call/result types, and sanitized failures.
Transport tests cover stalled headers/bodies, simultaneous deadlines, external cancellation, success/error/expanded-body limits, and no retries.
They also cover origin/method/redirect restrictions and synthetic TLS trust.
They do not test authentication middleware, real HA/TMDB, caching, refresh policy, browser Query/router integration, or physical behavior.

Run these commands from the checkout root:

```sh
bun install --frozen-lockfile
bun run quality
bun run test companion/src/
bun run mutate companion/src/home-status/schemas.ts
bun run mutate companion/src/home-status/client.ts
bun run mutate companion/src/http/main.ts
bun run mutate companion/src/http/transport.ts
```

The TLS beside-test needs OpenSSL on `PATH` and writable `/tmp/opencode`.
Fixture servers use free loopback ports and close after each test.
Mutation results must report survivors and incomplete execution separately; a nonzero run is not mutation verification.
Detailed command logs and mutation outcomes accompany the PR in the assignment's external evidence directory.

References: [Better Fetch schemas](https://better-fetch.vercel.app/docs/fetch-schema), [Bun fetch](https://bun.com/docs/runtime/networking/fetch.md), and [Bun server](https://bun.com/docs/runtime/http/server.md).
