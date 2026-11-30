# Effect v4 patterns for a large Bun and Preact codebase

**Effect 4 is released and is an LTS line. The current version is `effect@4.1.7`, built from `Effect-TS/effect` `main`. Several names in v4-beta-era advice are now wrong: `ServiceMap` is `Context`, and `effect/unstable/*` imports are `effect/*`.**
The archived `Effect-TS/effect-smol` repository says V4 moved to `Effect-TS/effect`. [effect-smol README][smol] · [4.0 release post][rel40]
Sources checked on 2026-11-30 against `Effect-TS/effect@3260f0d`, `Effect-TS/tsgo@e95239a`, and `Effect-TS/language-service@cb91d70`.
All packages in the monorepo ship together at one version, `4.1.7`. [npm `effect`][npm-effect] · [MIGRATION.md versioning][mig-versioning]
The snippets below type-check with `tsc --strict` against the published `4.1.7` packages. The server snippet ran on Bun 1.4.4 (see [Verification](#verification-done-for-this-note)).

## Release state and naming changes since the betas

| Topic                   | v3 or v4 beta name                                          | v4.1.7 name                                                      | Source                                                           |
| ----------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| Service key             | `Context.Tag`, `Effect.Tag`, `Effect.Service`, `ServiceMap` | `Context.Service`                                                | [services.md][mig-services] · [CHANGELOG beta.44][cl-servicemap] |
| Unstable module paths   | `effect/unstable/http`, `effect/unstable/rpc`, ...          | `effect/http`, `effect/rpc`, ... No compatibility exports remain | [MIGRATION.md][mig-unstable] · [CHANGELOG rc.118][cl-unstable]   |
| Platform packages       | `@effect/platform`, `@effect/rpc`, `@effect/experimental`   | Merged into `effect`. `@effect/platform-*` remain per runtime    | [MIGRATION.md][mig-consolidation]                                |
| `Either`                | `effect/Either`, `Effect.either`                            | `effect/Result`, `Effect.result`                                 | [v3-to-v4 map][map-either] · [map][map-effect-either]            |
| `catchAll`              | `Effect.catchAll`                                           | `Effect.catch`                                                   | [v3-to-v4 map][map-catchall]                                     |
| Scoped layers           | `Layer.scoped`                                              | `Layer.effect` (excludes `Scope` itself)                         | [v3-to-v4 map][map-layer-scoped]                                 |
| Runtime                 | `Runtime<R>`, `Runtime.runFork(rt)`                         | `Context<R>`, `Effect.runForkWith(ctx)`                          | [runtime.md][mig-runtime]                                        |
| Layer naming            | `Foo.Default`, `Foo.Live`                                   | `Foo.layer`, with variants `layerTest`, `layerConfig`            | [services.md][mig-services-naming]                               |
| Language service on TS7 | `@effect/language-service`                                  | `@effect/tsgo`                                                   | [language-service README][ls-readme]                             |

Stability tags matter for an agent-enforced codebase.
`@stability unstable` APIs can break in minor releases, and `@stability experimental` APIs can break in patch releases.
`http`, `http-api`, `rpc`, `reactivity`, `observability`, `persistence`, `workers` and others are unstable, and "moving these modules does not stabilize their APIs".
Every module outside the `effect` package, including `@effect/platform-bun` and `@effect/platform-browser`, is currently unstable. [MIGRATION.md][mig-unstable]
The 4.0 post says the team will promote modules to stable based on production feedback. [4.0 release post][rel40]
LTS covers bug fixes until September 2029, or one year after 5.0 ships, whichever is later. [4.0 release post][rel40] · [README LTS][readme-lts]

## 1. Services and layers

**Defining a service.** v4 uses one API, `Context.Service`. The class form is `Context.Service<Self, Shape>()(id)`. The type parameters come first and the id string second, the reverse of v3. [services.md][mig-services]
`Context.Service<Self>()(id, { make })` stores a constructor effect on the class but does not generate a layer.
`dependencies` and the auto-generated `.Default` layer are gone. You write `static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(...))`. [services.md][mig-services-make]
Static accessor proxies (`Notifications.notify(...)`) are gone because they erased generics. `Service.use(fn)` and `Service.useSync(fn)` replace them.
The guide still says to prefer `yield*` because `use` can hide a dependency from the call site. [services.md][mig-services-use]
`Context.Reference<T>(id, { defaultValue })` defines a service that has a default value. It replaces most `FiberRef` uses. [services.md][mig-services-ref] · [MIGRATION.md][mig-index]

`LLMS.md` in the repo is the team's own guidance for agents. Its rules on services: [LLMS.md services][llms-services]

- Prefer services to encapsulate behaviour "over other approaches".
- Extend `Context.Service`, return the implementation through `Service.of({...})`, and attach `static readonly layer`.
- Use an id that "should include the package name and the subdirectory path to the service file", for example `"myapp/db/Database"`.
- Get the shape type as `Database["Service"]`.

**Requirement leakage.** Service methods should have `R = never`.
The docs mark `query: (sql) => Effect<unknown, never, Config | Logger>` as the pattern to avoid. Dependencies resolve while the layer is built, not on each call. [Managing Layers][docs-layers] · [Managing Services][docs-services]
The `leakingRequirements` diagnostic enforces this rule. [tsgo rules](#10-enforcement-for-agents)
The `UserRepository` example shows how to name layers by what they provide. [layer-composition example][ex-layer-composition]

- `layerNoDeps: Layer<UserRepository, never, SqlClient>` is the unwired layer.
- `layer: Layer<UserRepository, ConfigError | SqlError>` is wired with `Layer.provide` and exposes only the service.
- `layerWithSqlClient` is wired with `Layer.provideMerge` and exposes both services.

The HttpApi fixtures add `layerMemory` as an in-memory test variant. [Users.ts fixture][ex-users-server]

**Mapping to a deep module.** A `Context.Service` class is one interface (`Shape`) and one tag.
The implementation lives in the closure passed to `Layer.effect`, so callers cannot reach it.
Construction-time dependencies sit in the layer's third type parameter and stay out of the shape.
In the official `Users` example, the SQL driver and migrations are "implementation details, so this layer requires nothing" (`Layer.Layer<Users>`). [Users.ts fixture][ex-users-server]
That matches one interface object per module, with `main.ts` exporting the class.

**Layer composition and memoization.** `Layer.provide`, `Layer.provideMerge`, `Layer.mergeAll`, `Layer.unwrap`, `Layer.orDie`, `Layer.fresh` and `Layer.mock` are present in `Layer.ts`. [Layer.ts][src-layer]
`Effect.provide` accepts an array of layers. The `provideMergeAllToArray` diagnostic suggests that form. [tsgo README][tsgo-rules]
Memoization changed in v4.
A layer that an enclosing `Effect.provide` or runtime already built is reused by nested `provide` calls.
Sibling `provide` calls still build separate copies.
`Effect.provide(layer, { local: true })` and `Layer.fresh` opt out.
The guide still recommends composing layers once over relying on this reuse. [layer-memoization.md][mig-memo]

**Entry points.** `Layer.launch(layer)` turns a layer into a long-running `Effect<never>`.
`BunRuntime.runMain` installs SIGINT and SIGTERM handlers and interrupts fibers for graceful shutdown. [run-main example][ex-run-main] · [layer-launch example][ex-layer-launch]
`ManagedRuntime.make(layer, { memoMap })` bridges Effect into non-Effect code.
The official example mounts it inside **Hono** handlers with `runtime.runPromise(...)` and calls `runtime.dispose()` on SIGINT and SIGTERM.
It shares one `Layer.makeMemoMapUnsafe()` across runtimes so memoization works between `ManagedRuntime` instances. [ManagedRuntime with Hono][ex-managed-runtime]
`ManagedRuntime` exposes `runPromise(effect, { signal })`, `runFork`, `runSyncExit`, `runCallback`, `context()` and `dispose()`. [ManagedRuntime.ts][src-managed-runtime]

**Test layers.** The pattern is a `layerTest` static next to `layer`, with a test-state service such as a `Ref` merged in through `Layer.provideMerge` so tests can inspect it. [layer-tests example][ex-layer-tests]
`Layer.mock` builds partial mocks. [Layer.ts][src-layer]

**Granularity.** No primary source gives a numeric rule.
The guidance is to "build focused service layers, then compose them". [LLMS.md][llms-services]
The HttpApi example adds an aggregate error per service so that service and endpoint signatures stay short. [UserErrors.ts][ex-user-errors]

Snippet (service, layer, tagged error, schema-decoded `HttpClient` call, verified):

```ts
// contract.ts: shared by server and browser
import { Schema } from "effect";

export const MovieId = Schema.Int.pipe(Schema.brand("MovieId"));
export type MovieId = typeof MovieId.Type;

export class Movie extends Schema.Class<Movie>("Movie")({
  id: MovieId,
  title: Schema.String,
  release_date: Schema.String,
}) {}

export class TmdbError extends Schema.TaggedError<TmdbError>()("TmdbError", {
  cause: Schema.Defect(),
}) {}

export class MovieNotFound extends Schema.TaggedError<MovieNotFound>()(
  "MovieNotFound",
  { id: MovieId },
  { httpApiStatus: 404 },
) {}
```

```ts
// server: one deep module
import { Config, Context, Effect, flow, Layer, Schedule } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { Movie, type MovieId, TmdbError } from "./contract.ts";

export class Tmdb extends Context.Service<
  Tmdb,
  {
    movie(id: MovieId): Effect.Effect<Movie, TmdbError>;
  }
>()("homescreen/tmdb/Tmdb") {
  static readonly layer = Layer.effect(
    Tmdb,
    Effect.gen(function* () {
      const token = yield* Config.Redacted("TMDB_TOKEN");
      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.mapRequest(
          flow(
            HttpClientRequest.prependUrl("https://api.themoviedb.org/3"),
            HttpClientRequest.bearerToken(token),
            HttpClientRequest.acceptJson,
          ),
        ),
        HttpClient.filterStatusOk,
        HttpClient.timeout("5 seconds"),
        HttpClient.retryTransient({ schedule: Schedule.exponential(100), times: 2 }),
      );

      const movie = Effect.fn("Tmdb.movie")(function* (id: MovieId) {
        yield* Effect.annotateCurrentSpan({ id });
        return yield* client.get(`/movie/${id}`).pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(Movie)),
          Effect.mapError((cause) => new TmdbError({ cause })),
        );
      });

      return Tmdb.of({ movie });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}
```

## 2. Errors

`Schema.TaggedError<Self>()(tag, fields, annotations?)` is the documented way to define errors. It is `@stability stable`. [LLMS.md][llms-errors] · [SCHEMA.md TaggedError][schema-taggederror] · [Schema.ts][src-schema-taggederror]
Instances can be yielded directly (`return yield* new NotFound({...})`). LLMS.md says to always `return` when raising so TypeScript narrows. [LLMS.md][llms-gen]
`Data.TaggedError` still exists. The `preferSchemaTaggedError` diagnostic suggests `Schema.TaggedError` instead. [tsgo README][tsgo-rules]
`Schema.Defect()` is now a function call. It types a `cause` field that holds an arbitrary thrown value. [Schema.ts][src-schema-defect]

Recovery APIs:

- `Effect.catchTag(tag | [tags], handler)`, `Effect.catchTags({...})`, and `Effect.catch`, which was `catchAll` in v3. [LLMS.md][llms-errors] · [v3-to-v4 map][map-catchall]
- In v4, typed recovery skips causes that contain defects. Use `Effect.catchCause` to see the full cause. [v3-to-v4 map][map-catchall]
- New "reason" errors: a wrapper error with a tagged `reason` union, handled with `Effect.catchReason`, `Effect.catchReasons` and `Effect.unwrapReason`. [reason-errors example][ex-reason-errors]
- The official HttpApi example uses this to keep many domain errors behind one type per module (`UsersError { reason: UserNotFound | SearchQueryTooShort }`).
- In that example, infrastructure failures (`SqlError`, `SchemaError`) become defects with `Effect.die`, "to keep the service interface focused on domain errors". [Users.ts fixture][ex-users-server] · [UserErrors.ts][ex-user-errors]

Expected errors and defects work as in v3. Defects (`Effect.die`, `orDie`) do not appear in the `E` type. [Two error types][docs-errors]

**Across RPC.** Each RPC declares `error`. The server encodes the whole `Exit` with `Rpc.exitSchema`. The failure side includes the RPC error schema, middleware error schemas, and stream errors. [Rpc.ts exitSchema][src-rpc-exit]
A payload the server cannot decode becomes a defect on that one request. The client stays usable. [RpcServer test][src-rpc-test]
Client transport failures surface as `RpcClientError`. [RpcClientError.ts][src-rpc-client-error]

**Across HttpApi.** An error schema carries its status through `HttpApiSchema.status(code)` or the `httpApiStatus` annotation on a `TaggedError`.
`HttpApiSchema.asNoContent` sends an empty body. Predefined `HttpApiError.*` types cover common statuses. [HTTPAPI.md errors][httpapi-errors] · [Users.ts api fixture][ex-users-api]
4.1 added opt-in RFC 9457 Problem Details through `HttpApiError.Problem` and `HttpApiMiddleware.ProblemDetails`. [4.1 release post][rel41]
The derived `HttpApiClient` decodes the error schemas back into typed failures. [HTTPAPI.md][httpapi-overview]

**Observed wire format** (local run, see [Verification](#verification-done-for-this-note)): `TmdbError` with `cause: Schema.Defect()` serialized as `{"_tag":"TmdbError","cause":{"name":"HttpClientError","message":"StatusCode: non 2xx status code (401 GET https://api.themoviedb.org/3/movie/550)"}}`.
That body carries the upstream URL to the client. Over RPC the same error arrived inside `{"_tag":"Exit","exit":{"_tag":"Failure","cause":[{"_tag":"Fail","error":{...}}]}}`.

## 3. Schema in v4

Schema is part of `effect`. The `obsoleteSchemaImport` diagnostic flags imports from `@effect/schema`. [tsgo README][tsgo-rules]
The migration guide lists the renames: [schema.md][mig-schema]

- `annotations` is now `annotate`.
- `*FromSelf` schemas are renamed.
- `filter` is now `.check(Schema.makeFilter(...))` and `Schema.is*` checks.
- `transform` and `transformOrFail` are now `decodeTo` and `SchemaTransformation`.
- `optionalWith` is replaced by a decision tree.
- `Schema.Data` and `validate*` are removed.

LLMS.md tells agents: "**AVOID using predicates or manual parsing**, instead use `Schema`". [LLMS.md][llms-schema]
SCHEMA.md publishes `schema-benchmarks` timings against Valibot 1.5 and Zod 4.6. Effect is slower than Valibot in most rows, faster than Zod on parse-and-collect-errors, and slower than Zod on typed codecs. [SCHEMA.md performance][schema-perf]
There are experimental JIT and AOT compilers. The AOT compiler generates modules "where `new Function` is forbidden". [SCHEMA.md compilers][schema-compilers]

**Standard Schema.** A schema is not a Standard Schema by default.
Wrap it with `Schema.toStandardSchemaV1(schema, { leafHook?, checkHook? })`, which returns `StandardSchemaV1<Encoded, Type> & S`. It is stable.
`Schema.toStandardJSONSchemaV1` exists for the proposed Standard JSON Schema. [Schema.ts toStandardSchemaV1][src-standard-schema]
SCHEMA.md has a TanStack Form integration that formats errors with the `StandardSchemaV1` formatter and parses inputs, including number-from-string and empty-string-to-undefined. That example uses `@tanstack/react-form`. [SCHEMA.md TanStack Form][schema-tanstack-form]

**Brands.** `Schema.brand("UserId")` is type-only. It adds no runtime check and no AST metadata, and `SchemaRepresentation` drops it.
Use `Schema.fromBrand(id, Brand.check(...))` to reuse runtime checks from a `Brand` constructor. [SCHEMA.md branding][schema-brand]
Generated code needs brands applied again by hand. [SCHEMA.md branding][schema-brand]

**Boundaries.** `Schema.decodeUnknownEffect`, `HttpClientResponse.schemaBodyJson`, canonical JSON and StringTree codecs (`toCodecJson`, `toCodecStringTree`), and FormData and URLSearchParams codecs. [SCHEMA.md serialization][schema-serialization]
HttpApi path parameters decode through `Schema.toCodecStringTree`, so `Schema.Int` works as a path parameter. [Users.ts api fixture][ex-users-api]

**JSON Schema and OpenAPI.** `Schema.toJsonSchemaDocument` exports JSON Schema. JSON Schema can also be imported. [SCHEMA.md JSON Schema][schema-jsonschema] · [JSON Schema docs][docs-jsonschema]
The draft-07-only `JSONSchema` module became the dialect-neutral `JsonSchema`. [v3-to-v4 map][map-jsonschema]
`OpenApi.fromApi(api)` builds OpenAPI 3.1 from an `HttpApi`. [OpenApi.ts][src-openapi]

**Schema compared with Zod in this repo's constraints.** Effect Schema needs the `toStandardSchemaV1` wrapper before TanStack Form or other Standard Schema consumers can use it.
Effect Schema is the same schema type used by HttpApi, RPC, HttpClient decoding and Atom `kvs`, so one definition covers the server contract and the client decoder. [Atom.ts kvs][src-atom-kvs] · [HTTPAPI.md design][httpapi-overview]
This note did not check how Zod and Orval interoperate with Effect. Bundle cost is in [Bundle size](#bundle-size).

## 4. HTTP server on Bun

`@effect/platform-bun` provides the following. [BunHttpServer.ts][src-bun-server] · [package README][bun-readme]

- `BunHttpServer.layer(options)`: the server plus `HttpPlatform`, an ETag generator and `BunServices`.
- `layerServer`, `layerHttpServices` and `layerConfig` (options from `Config`).
- `layerTest`: an ephemeral port plus an `HttpClient` pointed at it.
- `BunRuntime.runMain`.
- Bun implementations of FileSystem, Path, sockets, workers, Redis, crypto and child processes.

The server is built on `Bun.serve`. It supports streaming bodies, multipart, file responses and WebSocket upgrades. Other protocol upgrades fail. [BunHttpServer.ts][src-bun-server]
Bun's 10-second `idleTimeout` is disabled unless you set it. The migration map says directly exposed servers "should set it". [v3-to-v4 map][map-bun-idle]
The package is `@stability unstable`. [BunHttpServer.ts][src-bun-server]

**Routing.** v4 has one `HttpRouter` service.
Routes register as layers through `HttpRouter.add`, `HttpRouter.use` and `HttpRouter.addAll`. `HttpRouter.serve(routesLayer)` produces the server layer.
`HttpRouter.middleware`, `HttpRouter.cors`, `HttpRouter.toWebHandler` and `HttpEffect.toWebHandler` are available. [HttpRouter.ts][src-router] · [layer-launch example][ex-layer-launch]
`HttpApp` was removed. An HTTP app is now `Effect<HttpServerResponse, E, R | HttpServerRequest>`.
Custom router tags (`HttpRouter.Tag`, `HttpRouter.Default`) were removed. [v3-to-v4 map][map-httpapp] · [map][map-router]
`HttpStaticServer.make` and `HttpStaticServer.layer` serve a directory. They handle index files, an optional SPA fallback, MIME types, cache-control, byte ranges and `304`. [HttpStaticServer.ts][src-static]

**HttpApi.** HttpApi is schema-first: `HttpApi` > `HttpApiGroup` > `HttpApiEndpoint`.
Handlers come from `HttpApiBuilder.group(api, name, build)`. `HttpApiBuilder.layer(api, { openapiPath })` registers the routes.
`HttpApiScalar.layer(api)` and `HttpApiSwagger.layer(api)` serve docs. `HttpApiClient.make(api)` derives a typed client. [HTTPAPI.md][httpapi-overview] · [HttpApi example][ex-httpapi]
The official example says API definitions "should **always** be seperate from the server implementation ... Ideally ... a seperate package in a monorepo". [HttpApi example][ex-httpapi]
HttpApi covers streaming requests and responses (raw bytes, NDJSON, SSE), multipart, cookies, security middleware and `HttpApiTest` for in-memory handler tests. [HTTPAPI.md][httpapi-toc] · [HttpApi testing example][ex-httpapi-test]

**RPC.** `Rpc.make(tag, { payload, success, error, stream })`, then `RpcGroup.make(...rpcs)`, then `group.toLayer(Effect<handlers>)`.
On the server, `RpcServer.layerHttp({ group, path, protocol: "http" | "websocket" })` defaults to WebSocket.
On the client, `RpcClient.make(group)` over `RpcClient.layerProtocolHttp({ url, batch? })`. The `batch` option sends concurrent requests from one client in one HTTP request.
Serializations: `RpcSerialization.layerJson`, `layerNdjson`, `layerJsonRpc`, `layerNdJsonRpc` and `layerSchemaBinary({ fingerprintPayloads? })`.
Other protocols: socket, worker (`RpcClient.layerProtocolWorker`) and stdio. `RpcMiddleware.Service` handles auth. `RpcTest.makeClient` gives an in-memory client.
`OpenRpc` (added in 4.1.3) generates OpenRPC documents. [RpcServer.ts][src-rpc-server] · [RpcClient.ts][src-rpc-client] · [RpcSerialization.ts][src-rpc-serialization] · [rpc index][src-rpc-index] · [RPC fixture][ex-rpc-schemas] · [RPC e2e fixture][ex-rpc-e2e]
`effect/reactivity/AtomRpc` and `AtomHttpApi` connect either client to atoms with query and mutation helpers and reactivity-key invalidation. [AtomRpc.ts][src-atom-rpc]

**HttpApi compared with RPC.** No primary source recommends one over the other for calls from an app to its own server.
This is what each one documents:

| Concern                   | HttpApi                                                            | RPC                                                                            |
| ------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Wire shape                | REST paths, status codes, content types, documented in OpenAPI 3.1 | One endpoint. Tagged request envelopes, `Exit`-encoded responses               |
| Docs and external clients | Scalar or Swagger UI, OpenAPI JSON, any HTTP client                | OpenRPC document (4.1.3+). Needs the Effect client or a JSON-RPC serialization |
| Streaming                 | Bytes, NDJSON, SSE, both directions                                | `stream: true` RPCs over HTTP, NDJSON, WebSocket or workers                    |
| Batching                  | None documented                                                    | `layerProtocolHttp({ batch })`                                                 |
| Typed errors              | Per-endpoint error schemas with HTTP statuses                      | Per-RPC error schema in the `Exit`                                             |
| Measured client bundle    | 63.5 kB gzip (fixture below)                                       | 57.6 kB gzip (fixture below)                                                   |

## 5. HTTP client

`effect/http` contains `HttpClient`, `HttpClientRequest`, `HttpClientResponse`, `HttpClientError` and `FetchHttpClient`.
`FetchHttpClient.layer` wraps `globalThis.fetch`. `FetchHttpClient.Fetch` and `FetchHttpClient.RequestInit` are `Context.Reference`s that override the fetch function and its init. [FetchHttpClient.ts][src-fetch] · [v3-to-v4 map][map-fetch]
Exports of `HttpClient.ts`: [HttpClient.ts][src-httpclient]

- Composition: `mapRequest`, `mapRequestEffect`, `filterStatusOk`, `filterStatus`, `transform`, `tap`, `catchTag`, `followRedirects`, `withScope`, `withCookiesRef`.
- `retry` and `retryTransient({ schedule, times })`, which retries network errors and transient statuses.
- `timeout(duration)` (new in 4.1). It covers each attempt but not body reads made after `timeout` is applied. The JSDoc says to time out `response.json` separately. [HttpClient.ts timeout][src-http-timeout]
- **`withRateLimiter`** (unstable). It is driven by a `RateLimiter` service with `limit`, `window`, `key`, `fixed-window` or `token-bucket`, and `tokens`.
  - It reads `Retry-After` and rate-limit headers. It retries `429` through the limiter without limit unless you set `times`.
  - Adaptive learning from `Retry-After` is on by default. [HttpClient.ts withRateLimiter][src-http-ratelimit]
- `withCircuitBreaker` and `circuitBreakerClassifier`. [HttpClient.ts][src-httpclient]

**Rate limiting.** The v3 core `effect/RateLimiter` was **not ported**.
`effect/persistence/RateLimiter` is "a keyed persistence service with different semantics". It has memory and Redis stores (`layerStoreMemory`, `layerStoreRedis`). [v3-to-v4 map][map-ratelimiter] · [RateLimiter.ts][src-ratelimiter]

**Decoding.** Use `HttpClientResponse.schemaBodyJson(schema)` after `filterStatusOk`, or `matchStatus` for per-status handling. [HttpClient example][ex-httpclient] · [HttpClientResponse.ts][src-httpclient-response]
Wrap failures in a domain `TaggedError` with `cause: Schema.Defect()`. [HttpClient example][ex-httpclient]

**Tracing.** Every request creates a client span named by `SpanNameGenerator`, which defaults to the method. Spans carry `http.request.method` and related attributes.
Trace context propagation is on by default through `TracerPropagationEnabled`. `TracerDisabledWhen` skips tracing for selected requests. [HttpClient.ts tracer refs][src-http-tracer]

## 6. OpenAPI generator

`@effect/openapi-generator` (CLI `openapigen`) reads OpenAPI 3.x or Swagger 2.0. Swagger 2.0 goes through `swagger2openapi`. It writes **one TypeScript file to stdout**. [main.ts][src-openapigen-main] · [OpenApiGenerator.ts][src-openapigen]

```sh
openapigen --spec tmdb.json --name TmdbClient --format httpclient --patch keep.json > Tmdb.ts
```

Flags: `-s/--spec`, `-n/--name`, `-p/--patch`, and `-f/--format`.
`--patch` takes a JSON Patch file (`.json`, `.yaml`, `.yml`) or inline JSON array. It is repeatable and applied in order.
`--format` takes one of three values: [main.ts][src-openapigen-main]

- `httpclient`: Effect Schemas plus a `make(httpClient)` client with one method per operation.
- `httpclient-type-only`: TypeScript types without runtime schemas.
- `httpapi`: an `HttpApi` definition.

There is no flag to select operations. JSON Patch is the documented way to edit the spec before generation.
The programmatic API adds `onEnter` (a JSON Schema node hook), `includeSchemas` and `closeObjects`. `closeObjects` is `@stability experimental`. [OpenApiGenerator.ts options][src-openapigen-options]

**Maturity.** All non-core packages are `@stability unstable`. [MIGRATION.md][mig-unstable]
The Effect team uses the generator on large specs. `@effect/ai-openai` regenerates `src/Generated.ts` from the full OpenAI spec. The output is 77,523 lines, 379 operations on the client interface.
That config uses 14 patches plus `excludeAnnotations: [examples, default]`, `closeObjects: true` and text replacements through the internal `ai-codegen` tool. [codegen.yaml][src-openai-codegen] · [Generated.ts][src-openai-generated] · [ai-codegen Generator.ts][src-ai-codegen]

**Local run against TMDB v3** (148 paths, 152 operations, `openapigen` 4.1.7 on Node 26, 2026-11-30):

| Input                                          | Format       | Time  | Output               | `tsc --strict` (TS 5.9)                                                   |
| ---------------------------------------------- | ------------ | ----- | -------------------- | ------------------------------------------------------------------------- |
| Full spec                                      | `httpclient` | 0.5 s | 4,247 lines, 1.27 MB | 13 errors: spec `default: null` and string defaults typed into `annotate` |
| Full spec                                      | `httpapi`    | <1 s  | 2,280 lines, 1.11 MB | 13 errors, same cause                                                     |
| Patch replacing `/paths` with 3 consumed paths | `httpclient` | <1 s  | 249 lines, 42 kB     | 2 errors, same cause                                                      |
| Spec with `default`, `example(s)` keys removed | `httpclient` | <1 s  | 4,247 lines, 0.91 MB | 0 errors                                                                  |

The TMDB schemas are inline, so the generated types are named per operation (`AuthenticationValidateKey200`).
The output also uses `StructWithRest` with a `Schema.Json` index, because the spec leaves `additionalProperties` open.
The CLI exposes neither `excludeAnnotations` nor `closeObjects`. Preprocess the spec or call the API.

## 7. Browser platform

`@effect/platform-browser` modules: [browser src][src-browser] · [package README][browser-readme]

- `BrowserRuntime.runMain`: a root runner that interrupts the main fiber on `pagehide`.
- `BrowserHttpClient`: re-exports the fetch layer and adds an `XMLHttpRequest` client.
- `BrowserKeyValueStore`: `layerLocalStorage`, `layerSessionStorage`, `layerIndexedDb`.
- `BrowserPersistence`: IndexedDB-backed `Persistence`.
- `IndexedDb*`: database, table, query builder and versioning.
- `BrowserWorker` and `BrowserWorkerRunner`.
- `BrowserSocket`, `BrowserStream`, `BrowserCrypto`.
- `Clipboard`, `Geolocation`, `Permissions`.

The package is unstable. [MIGRATION.md][mig-unstable]

## Bundle size

**Official numbers.** The only published figure is **7.1 kB minified and gzipped for a minimal program**, compared with 35.6 kB in 3.x. It was built "from identical source, minified and gzipped". [MIGRATION.md][mig-bundle] · [4.0 release post][rel40]
The core "supports aggressive tree-shaking" and has zero runtime dependencies. [MIGRATION.md][mig-bundle] · [4.0 release post][rel40]
`sideEffects` lists only the Schema JIT `enable` entry. [effect package.json][src-effect-pkg]
No official numbers exist for Schema, HttpClient or Atom programs. The repo has bundle fixtures (`basic.ts`, `schema-class.ts`, `http-client.ts`, ...) measured with Rollup, esbuild lowering and terser, but publishes no results. [bundle tool README][src-bundle-readme] · [fixtures][src-bundle-fixtures]

**Local measurement, not official.** `effect@4.1.7` from npm, `bun build --minify --target=browser --format=esm` (Bun 1.4.4), `gzip -9`.
The basic, schema-class and http-client fixtures are copies of the repo's fixtures. The rest were written for this note.

| Fixture                                                                                         | Min bytes | Gzip bytes |
| ----------------------------------------------------------------------------------------------- | --------: | ---------: |
| `Effect.succeed(123).pipe(Effect.runFork)`                                                      |    23,949 |      8,555 |
| `Schema.Struct` + `decodeUnknownSync`                                                           |    76,026 |     25,378 |
| `Schema.Class` + `decodeUnknownEffect` (repo fixture)                                           |    81,542 |     27,222 |
| `FetchHttpClient` GET + `res.json` (repo fixture)                                               |    88,586 |     29,573 |
| HttpClient + `Schema.decodeUnknownEffect` of `res.json`                                         |   130,902 |     43,463 |
| HttpClient + `filterStatusOk` + `retryTransient` + `schemaBodyJson`                             |   147,989 |     49,085 |
| `Atom.make` + derived atom + `AtomRegistry` (no React)                                          |   135,141 |     44,408 |
| `Atom.runtime(FetchHttpClient.layer)` + schema-decoded GET                                      |   175,720 |     57,652 |
| `RpcClient` over `layerProtocolHttp` + `layerJson`                                              |   175,463 |     57,591 |
| `HttpApiClient.make` for one endpoint                                                           |   192,663 |     63,518 |
| This note's `client.ts` (RPC + HttpApi clients, `ManagedRuntime`, `Atom.family`, Match reducer) |   254,092 |     83,385 |

Sizes overlap: every row includes the core runtime.
Rows exclude `@effect/atom-react`, `react` and `scheduler`.
The basic row is 8.6 kB here against the official 7.1 kB. The two used different toolchains.

Tree-shaking of `import { X } from "effect"` depends on the bundler.
With Bun the barrel import and the deep import (`effect/Effect`) gave the same size.
With esbuild 0.25 the barrel version of the HttpClient + Schema fixture grew from 49 kB to 135 kB gzip. It pulled in `crypto/internal/chacha.js`, `Cron.js` and `net/NetAddress.js`.
The repo's own fixtures use deep imports. [bundle fixtures][src-bundle-fixtures]
The tsgo plugin can enforce an import style with `namespaceImportPackages` and `barrelImportPackages`. [tsgo options][tsgo-options]

## Browser support for webOS 23 (Chromium 94)

The repo compiles with `"target": "ES2022"`. Published code is not lowered further. [tsconfig.base.json][src-tsconfig]
No primary source declares a minimum browser version. The README lists TypeScript 5.9+, Node.js 22.19+ and `strict`. [README requirements][readme-req]
Bundling the fixtures above with esbuild `--target=chrome94` produced output within about 220 bytes of `--target=esnext`. ES2022 syntax needs almost no lowering for Chromium 94.

Grep of the published `effect@4.1.7` `dist` for runtime APIs newer than Chromium 94, then reading each hit:

| API (first Chrome)                                       | Where it appears                                                                                                                                            | Effect on a Chromium 94 client                                                            |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `structuredClone` (98)                                   | `http-api/internal/httpApiScalar` (bundled Scalar UI), `encoding/Xml`                                                                                       | Not on browser client paths                                                               |
| `Array#findLast` / `findLastIndex` (97)                  | JSDoc examples only. Calls are Effect's own `Arr.findLast`                                                                                                  | None                                                                                      |
| `toSorted` / `toReversed` / `toSpliced` (110)            | JSDoc in `TxHashMap`, Scalar UI bundle                                                                                                                      | None                                                                                      |
| `Object.groupBy`, `Promise.withResolvers`                | No hits                                                                                                                                                     | None                                                                                      |
| `WeakRef`, `FinalizationRegistry` (84)                   | `Atom.family` and `HttpClient`, both feature-detected. [Atom.ts][src-atom-family] · [HttpClient.ts][src-http-finreg]                                        | Supported in 94 and guarded                                                               |
| `Symbol.dispose` / `asyncDispose` (134)                  | `Effect.acquireDisposable` and a `[Symbol.asyncDispose]` method on `ManagedRuntime`                                                                         | Only `acquireDisposable` needs it. The computed key becomes `"undefined"` and is harmless |
| **`AbortSignal.any` (116)**                              | `FetchHttpClient` streaming-body uploads (`HttpBody` `Stream` when stream bodies are detected) [FetchHttpClient.ts][src-fetch-any]                          | Throws only for streaming request bodies. Plain GET or JSON POST does not call it         |
| **`URL.canParse` (120)**                                 | `SchemaTransformation.urlFromString` (`Schema.URLFromString`), `JsonSchema` import, `HttpMiddleware` host check [SchemaTransformation.ts][src-url-canparse] | `Schema.URLFromString` decoding throws on 94. The other two are server-side               |
| `String#isWellFormed` (111)                              | `String.isWellFormed`, called through optional chaining with a regex fallback [String.ts][src-wellformed]                                                   | Guarded                                                                                   |
| `Uint8Array.fromBase64`                                  | `internal/base64`, guarded with a JS fallback [base64.ts][src-base64]                                                                                       | Guarded                                                                                   |
| `Array.fromAsync`, `RegExp.escape`, `Response.json`      | JSDoc examples only                                                                                                                                         | None                                                                                      |
| `Object.hasOwn` (93), `.at()` (92), `Error` `cause` (93) | Many modules                                                                                                                                                | Supported in 94                                                                           |

`AbortSignal.any` shipped in Chrome 116 and `URL.canParse` in Chrome 120, per MDN compat data. [MDN AbortSignal.any][mdn-any] · [MDN URL.canParse][mdn-canparse]
`@effect/atom-react` imports `scheduler` and calls `unstable_scheduleCallback`. [RegistryContext.ts][src-atom-scheduler]
Nobody has run the code on a real Chromium 94. See [Open questions](#open-questions-and-gaps).

## 8. UI integration

**Atom.** Atom is in core as `effect/reactivity`: `Atom`, `AtomRegistry`, `AtomRef`, `AsyncResult`, `Hydration`, `AtomRpc`, `AtomHttpApi` and `Reactivity`. It is `@stability unstable`. [Atom.ts][src-atom] · [reactivity index][src-reactivity-index]
It replaces the community `@effect-atom/atom` packages. Those are still on npm at 0.7.x, published from `tim-smart/effect-atom`. [npm @effect-atom/atom][npm-effect-atom] · [README packages][readme-packages]
The constructors:

- `Atom.make(value | (get) => ...)`.
- `Atom.runtime(layer)` returns a runtime factory with `.atom(effect)` and `.fn(...)`. Its layer is built per registry and disposed with the registry.
- `Atom.fn` writes start an Effect or Stream and expose an `AsyncResult`.
- `Atom.family`, `Atom.keepAlive`, `Atom.kvs`, which is schema-backed storage.
- `Atom.searchParam`. [Atom.ts][src-atom] · [Atom.test.ts runtime][src-atom-test]

`Reactivity` is process-local key invalidation. Mutations invalidate keys, and dependent atoms or streams rerun. [Reactivity.ts][src-reactivity]

**Bindings.** The official bindings are `@effect/atom-react`, `@effect/atom-solid` and `@effect/atom-vue`. **There is no Preact binding**, and `@effect/atom-preact` does not exist on npm. [README packages][readme-packages]
`@effect/atom-react` peer-depends on `react >=19 <20` and `scheduler >=0.25 <0.29`. [atom-react package.json][src-atom-react-pkg]
The hooks are `useAtomValue`, `useAtomSet`, `useAtom`, `useAtomSuspense`, `useAtomRefresh`, `useAtomSubscribe`, `useAtomRef`, `useAtomMount`, `useAtomInitialValues`, plus `RegistryProvider` and `ScopedAtom`.
They use `React.useSyncExternalStore`, context, refs and effects. `useAtomSuspense` throws a promise. [Hooks.ts][src-atom-hooks] · [RegistryContext.ts][src-atom-scheduler]
No primary source tests it under `preact/compat`. Without a binding, `AtomRegistry.subscribe` and `get` work with no framework. [AtomRegistry.ts][src-atom-registry]

**TanStack Query.** The Effect repo has no TanStack Query integration or example. Searching the repo for `tanstack`, `react-query` and `queryFn` found only the TanStack Form section of SCHEMA.md.
The primitives available: `Effect.RunOptions.signal` "can interrupt the fiber", and `ManagedRuntime.runPromise(effect, { signal })` accepts it. [Effect.ts RunOptions][src-run-options] · [ManagedRuntime.ts][src-managed-runtime]
So `queryFn: ({ signal }) => runtime.runPromise(effect, { signal })` interrupts the fiber when Query aborts. This note type-checked that pattern but no primary example shows it.

**Running effects from components.** The official integration pattern is one `ManagedRuntime` built from the app layer and used at every non-Effect edge, with a shared memo map. [ManagedRuntime with Hono][ex-managed-runtime] · [LLMS.md integration][llms-integration]
`Atom.runtime(layer)` scopes services to a registry instead. [Atom.test.ts][src-atom-test]

**State machines.** `Match` is stable. Only `Match.literals` and `Match.literalsExhaustive`, added in 4.1, are unstable. [Match.ts][src-match] · [4.1 release post][rel41]
It has `Match.type<T>()`, `Match.value`, `Match.valueTags(value, handlers)`, `Match.typeTags`, `Match.tag`, `Match.tags`, `Match.tagsExhaustive`, `Match.discriminatorsExhaustive`, `Match.when`, `Match.orElse` and `Match.exhaustive`. [Match.ts][src-match]
`Data.TaggedEnum<{...}>` and `Data.taggedEnum<T>()` give constructors plus `$is` and `$match`.
In v4 **`$match` no longer rejects extra case keys at compile time**. Prefer `Match.tagsExhaustive` or `Match.valueTags` when extra keys must fail. [Data.ts][src-data] · [v3-to-v4 map][map-taggedenum]
The `@effect/experimental` `Machine` actor runtime **was not ported to v4**.
The map points to `Rpc`/`RpcGroup` contracts with Cluster `Entity`, `Workflow`, or "a local actor built from Queue, Ref, PubSub, and scoped fibers". [v3-to-v4 map][map-machine]

Snippet (RPC client, HttpApi client, `ManagedRuntime` + `queryFn`, Atom, Match reducer, verified):

```ts
import { Context, Data, Effect, Layer, ManagedRuntime, Match } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { Atom, AtomRegistry } from "effect/reactivity";
import { RpcClient, RpcSerialization } from "effect/rpc";
import type { RpcGroup } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { MediaApi, MediaRpcs, MovieId } from "./contract.ts";

export class MediaRpcClient extends Context.Service<
  MediaRpcClient,
  RpcClient.RpcClient<RpcGroup.Rpcs<typeof MediaRpcs>, RpcClientError>
>()("homescreen/tv/MediaRpcClient") {
  static readonly layer = Layer.effect(MediaRpcClient)(RpcClient.make(MediaRpcs)).pipe(
    Layer.provide(RpcClient.layerProtocolHttp({ url: "/rpc" })),
    Layer.provide([FetchHttpClient.layer, RpcSerialization.layerJson]),
  );
}

export class MediaApiClient extends Context.Service<
  MediaApiClient,
  HttpApiClient.ForApi<typeof MediaApi>
>()("homescreen/tv/MediaApiClient") {
  static readonly layer = Layer.effect(
    MediaApiClient,
    HttpApiClient.make(MediaApi, { baseUrl: "/" }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}

const id = MovieId.make(550);
export const viaRpc = Effect.gen(function* () {
  const rpc = yield* MediaRpcClient;
  return yield* rpc.GetMovie({ id });
});
export const viaHttpApi = Effect.gen(function* () {
  const api = yield* MediaApiClient;
  return yield* api.movies.byId({ params: { id } });
});

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(MediaRpcClient.layer, MediaApiClient.layer),
);
export const queryFn = ({ signal }: { signal: AbortSignal }) =>
  runtime.runPromise(viaRpc, { signal });

const mediaAtoms = Atom.runtime(MediaRpcClient.layer);
export const movieAtom = Atom.family((movieId: MovieId) =>
  mediaAtoms.atom(MediaRpcClient.use((rpc) => rpc.GetMovie({ id: movieId }))),
);
export const focusedIndex = Atom.make(0);
const registry = AtomRegistry.make();
registry.set(focusedIndex, 1);
registry.subscribe(movieAtom(id), (result) => console.log(result._tag));

type State = Data.TaggedEnum<{
  Idle: {};
  Loading: { readonly id: MovieId };
  Ready: { readonly title: string };
  Failed: { readonly message: string };
}>;
const State = Data.taggedEnum<State>();
type Event = Data.TaggedEnum<{
  Open: { readonly id: MovieId };
  Loaded: { readonly title: string };
  Errored: { readonly message: string };
  Close: {};
}>;

export const reduce = (state: State, event: Event): State =>
  Match.valueTags(event, {
    Open: ({ id }) => State.Loading({ id }),
    Loaded: ({ title }) => (state._tag === "Loading" ? State.Ready({ title }) : state),
    Errored: ({ message }) => State.Failed({ message }),
    Close: () => State.Idle(),
  });

export const describeEvent = Match.type<Event>().pipe(
  Match.tagsExhaustive({
    Open: () => "open",
    Loaded: () => "loaded",
    Errored: () => "errored",
    Close: () => "close",
  }),
);
```

Contract and server for the RPC and HttpApi snippets (verified, then run on Bun):

```ts
// contract.ts (continued)
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api";
import { Rpc, RpcGroup } from "effect/rpc";

export class MediaApi extends HttpApi.make("media").add(
  HttpApiGroup.make("movies").add(
    HttpApiEndpoint.get("byId", "/movies/:id", {
      params: { id: MovieId },
      success: Movie,
      error: [MovieNotFound, TmdbError.pipe(HttpApiSchema.status(503))],
    }),
  ),
) {}

export class GetMovie extends Rpc.make("GetMovie", {
  payload: { id: MovieId },
  success: Movie,
  error: TmdbError,
}) {}
export class MediaRpcs extends RpcGroup.make(GetMovie) {}
```

```ts
// server main
import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Effect, Layer } from "effect";
import { HttpRouter } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { RpcSerialization, RpcServer } from "effect/rpc";

const MoviesHandlers = HttpApiBuilder.group(
  MediaApi,
  "movies",
  Effect.fn(function* (handlers) {
    const tmdb = yield* Tmdb;
    return handlers.handle("byId", ({ params }) => tmdb.movie(params.id));
  }),
);

const MediaRpcHandlers = MediaRpcs.toLayer(
  Effect.gen(function* () {
    const tmdb = yield* Tmdb;
    return MediaRpcs.of({ GetMovie: ({ id }) => tmdb.movie(id) });
  }),
);

const RpcRoutes = RpcServer.layerHttp({ group: MediaRpcs, path: "/rpc", protocol: "http" }).pipe(
  Layer.provide([MediaRpcHandlers, RpcSerialization.layerJson]),
);
const ApiRoutes = HttpApiBuilder.layer(MediaApi, { openapiPath: "/openapi.json" }).pipe(
  Layer.provide(MoviesHandlers),
);

const Main = HttpRouter.serve(Layer.mergeAll(ApiRoutes, RpcRoutes)).pipe(
  Layer.provide(Tmdb.layer),
  Layer.provide(BunHttpServer.layer({ port: 3000 })),
);
Layer.launch(Main).pipe(BunRuntime.runMain);
```

## 9. Large-scale project structure

Official guidance is spread across `LLMS.md`, the ai-docs examples and the docs site. No primary source gives a folder layout.

- **Agent guidance ships in the packages.** The published `effect` and `@effect/openapi-generator` tarballs contain `AGENTS.md`, `CLAUDE.md` and `ai-docs/`. `AGENTS.md` matches `LLMS.md`. Observed in `node_modules` from the npm install for this note. [LLMS.md][llms]
  - LLMS.md tells agents to prefer "this documentation and the Effect source code available in your environment".
  - The Effect blog recommends vendoring the Effect repo with `git subtree` under `repos/effect` and pointing `AGENTS.md` at `repos/effect/LLMS.md`. [coding agents post][blog-agents]
- **No `llms.txt`.** `https://effect.website/llms.txt` and `llms-full.txt` return 404. Each docs page has a `.md` twin, for example `/docs/v4/onboarding.md`. Checked 2026-11-30 with HTTP GET.
- **One service per file.** The service id names the package and path (`"myapp/db/Database"`). Layers are statics on the class: `layer`, `layerNoDeps`, `layerTest`, `layerMemory`. [LLMS.md][llms-services] · [layer-composition example][ex-layer-composition] · [services.md][mig-services-naming]
  - The `deterministicKeys` diagnostic checks that ids follow a configurable pattern derived from file paths. [tsgo README][tsgo-rules] · [tsgo options][tsgo-options]
  - The `serviceNotAsClass` diagnostic flags `Context.Service` used as a variable instead of a class. [tsgo README][tsgo-rules]
- **API definitions apart from implementations.** Shared HttpApi or Rpc definitions go in a separate module or package. The fixtures split `api/`, `domain/` and `server/`. [HttpApi example][ex-httpapi] · [fixtures tree][ex-httpapi-fixtures]
- **`Effect.gen` and `Effect.fn`.** [LLMS.md][llms-gen]
  - Use `Effect.gen` for inline code.
  - Use `Effect.fn("Name")` for reusable functions that should create a span. The name should match the function.
  - Use `Effect.fnUntraced` for library code and hot paths.
  - Do not write functions that only wrap and return `Effect.gen`.
  - Pass extra combinators as extra arguments to `Effect.fn`. "**Do not** use .pipe with Effect.fn".
  - Annotate return types with `Effect.fn.Return<A, E>`.
- **Tacit style.** The docs say to avoid point-free calls like `Effect.map(fn)` and `flow`, because overloads can erase generics. [Guidelines][docs-guidelines]
  - The official examples still use `flow` inside `HttpClient.mapRequest(flow(...))`. [HttpClient example][ex-httpclient]
- **Config.** `Config.String`, `Config.Redacted` and similar read from a `ConfigProvider`, which defaults to `process.env`. They are validated when yielded. [CONFIG.md][src-config]
  - `Layer.unwrap` builds layers from config. [layer-unwrap example][ex-layer-unwrap]
  - The `processEnv` diagnostics flag direct `process.env` reads. [tsgo README][tsgo-rules]
- **Other agent rules in LLMS.md.** Use `Predicate` helpers and never hand-written `isString`. Use `DateTime` and `Clock` instead of `Date`. Use `Schema` for all parsing. [LLMS.md][llms]

## 10. Enforcement for agents

**Tooling split.**

- On TypeScript 7 (native, tsgo) use **`@effect/tsgo`** (0.74.1). It is a patched TypeScript-Go with the Effect diagnostics built in. Supported versions: TypeScript `7.0.2` and `7.1.0-beta`, Oxlint `1.93.0` to `1.95.0`, `oxlint-tsgolint` `7.0.2006` and `7.0.2009`. [tsgo README][tsgo-readme]
- `@effect/language-service` (0.87.5) is the plugin for the JS-based `tsc`. Its README says "If you are using TypeScript 7.0 or newer, use `@effect/tsgo` instead". [language-service README][ls-readme]
- `@effect/eslint-plugin` was last published 2025-04-24 at 0.3.2. No v4 ESLint rule set exists. Linting moved to Oxlint presets. [npm @effect/eslint-plugin][npm-eslint] · [tsgo Oxlint setup][tsgo-oxlint]

**Running in CI.**

- `effect-tsgo patch` makes `tsc` (tsgo) report Effect diagnostics as normal diagnostics. `ignoreEffect{Suggestions,Warnings,Errors}InTscExitCode` control the exit code. Warnings and errors fail the build by default. [tsgo README][tsgo-linter] · [tsgo options][tsgo-options]
- Without patching: `effect-tsgo tsc -p tsconfig.json`, `npx @effect/tsgo diagnostics --project tsconfig.json` (structured output), `effect-tsgo oxlint --type-aware`, and `effect-tsgo vp check`. [tsgo README][tsgo-readme] · [tsgo README linter][tsgo-linter]
- Oxlint uses the `effecttsgo` plugin with presets `recommended`, `strict`, `correctness`, `antipattern`, `effect-native`, `style` and `maintainers`. `strict` makes every default-enabled diagnostic an error. Install with `effect-tsgo patch --oxlint`. [tsgo Oxlint setup][tsgo-oxlint]
- `@effect/language-service` has the same CLI shape: `patch`, `diagnostics --project`, `check`, `quickfixes`, `overview` and `layerinfo`. [language-service README CLI][ls-cli]

**Diagnostics relevant to the questions asked**, all from the tsgo rule table. [tsgo README][tsgo-rules]

- Correctness:
  - `floatingEffect` (default `error` under `src/**`).
  - `missingEffectContext`, `missingEffectError`, `missingLayerContext`.
  - `missingStarInYieldEffectGen` (`yield` without `*`), `missingReturnYieldStar`.
  - `anyUnknownInErrorContext`, `unsafeEffectTypeAssertion`.
  - `classSelfMismatch`, `genericEffectServices`, `duplicatePackage`, `outdatedApi` (v3 APIs in v4 code).
  - `unstableApiUsage` and `experimentalApiUsage`, with `allowedUnstableApis` and `allowedExperimentalApis` allowlists by module or export.
- Anti-patterns:
  - `leakingRequirements`, `strictEffectProvide` (`Effect.provide` outside entry points), `multipleEffectProvide`, `layerMergeAllWithDependencies`.
  - `runEffectInsideEffect`, `tryCatchInEffectGen`, `returnEffectInGen`.
  - `globalErrorInEffectFailure`, `effectTryWithoutCatch`, `lazyEffect`.
- Effect-native:
  - `globalFetch`, `globalDate`, `globalConsole`, `globalTimers`, `globalJson`, `globalRandom`, `processEnv`, each with an in-Effect variant.
  - `asyncFunction`, `newPromise`, `promiseAllInEffect`, `extendsNativeError`, `abortControllerInEffect`.
- Style:
  - `deterministicKeys`, `serviceNotAsClass`, `effectFnOpportunity`, `missingConcurrencyOption`.
  - `preferSchemaTaggedError`, `schemaNumber`, `strictBooleanExpressions`.
  - `preferNamespaceImport` and `preferBarrelImport`, driven by the `namespaceImportPackages` and `barrelImportPackages` options.
- The Effect repo's own config sets `namespaceImportPackages: ["effect", "@effect/*"]` and `effectFn: ["untraced"]`. [tsconfig.base.json][src-tsconfig-plugin]

Fit with this repo: `packages/tooling` pins `oxlint@1.93.0` (supported) and `oxlint-tsgolint@7.0.2007`.
`7.0.2007` is not in the tsgo 0.74.1 support list (`7.0.2006`, `7.0.2009`). [tsgo README][tsgo-readme]
The root catalog has `typescript7: npm:typescript@7.0.2`, which is supported. [tooling package.json][repo-tooling] · [root package.json][repo-root]

## 11. Testing

`@effect/vitest` 4.1.7 requires **Vitest 5** (`>=5.0.0 <6.0.0`). [vitest README][vitest-readme] · [vitest package.json][src-vitest-pkg]

- `it.effect` provides `TestClock` and `TestConsole` and a fresh `Scope` per test.
- `it.live` runs against the live environment.
- `it.layer(layer, { buildPerTest? })` and `layer(...)` share layers.
- `it.prop` and `it.effect.prop` run property tests from Schema arbitraries.
- `it.flakyTest` retries a flaky test.
- v3 `it.scoped` and `it.scopedLive` became `it.effect` and `it.live`. [v3-to-v4 map][map-vitest]

**No Bun test integration exists.** The repo has no `bun:test` references.
`it.effect` builds its environment from `Layer.mergeAll(TestConsole.layer, TestClock.layer())` plus a scope. [vitest internal][src-vitest-internal]
Those layers are public in `effect/testing` (`TestClock.layer`, `TestClock.adjust`, `TestClock.setTime`, `TestConsole.layer`), so `bun test` can provide them by hand. [TestClock.ts][src-testclock] · [TestClock docs][docs-testclock]
The `floatingEffectInVitest` diagnostic covers Vitest callbacks only. [tsgo README][tsgo-rules]
For HTTP and RPC code there is `HttpApiTest` (in-memory typed client), `RpcTest.makeClient`, and `BunHttpServer.layerTest`, which starts an ephemeral server with a client. [HttpApi testing example][ex-httpapi-test] · [RPC e2e fixture][ex-rpc-e2e] · [BunHttpServer.ts][src-bun-server]

## 12. Observability

Tracing, logging and metrics are part of the runtime.
`Effect.fn("name")` attaches a span through `Effect.withSpan`. `Effect.annotateCurrentSpan`, `Effect.annotateSpans` and `Effect.annotateLogs` add data. [LLMS.md][llms-gen] · [OTLP example][ex-otlp] · [Tracing docs][docs-tracing]
For export, LLMS.md recommends "the lightweight Otlp modules from `effect/observability` in new projects": `OtlpTracer.layer`, `OtlpLogger.layer`, `OtlpMetrics`, `OtlpSerialization.layerJson` and `PrometheusMetrics`.
These modules need only an `HttpClient`. The official example provides `FetchHttpClient.layer`. [LLMS.md observability][llms-observability] · [OTLP example][ex-otlp] · [observability src][src-observability]
`@effect/opentelemetry` (`NodeSdk`, `WebSdk`, `OtelTracer`, `OtelLogger`, `OtelMetrics`) is for existing OpenTelemetry SDK setups. It peer-depends on `@opentelemetry/*`.
`WebSdk` and `NodeSdk` are no longer in its root barrel. [opentelemetry README][otel-readme] · [v3-to-v4 map][map-otel]
`HttpClient` creates client spans and propagates trace headers by default (see [section 5](#5-http-client)).
`effect/devtools` streams spans and metrics to an external devtools process. It is unstable. [DevTools.ts][src-devtools]
No primary source covers browser-specific tracing beyond these modules. `OtlpTracer` over `FetchHttpClient` uses no Node APIs in the official example.

## Verification done for this note

- Cloned `Effect-TS/effect@3260f0d`, `Effect-TS/tsgo@e95239a` and `Effect-TS/language-service@cb91d70`. Checked every API name in this note against source.
- Installed `effect@4.1.7`, `@effect/platform-bun@4.1.7`, `@effect/openapi-generator@4.1.7` and `typescript@5.9` from npm. The snippets in sections 1, 2, 4, 5 and 8 type-check with `tsc --strict` and zero errors.
- Ran the server snippet on Bun 1.4.4 with a fake `TMDB_TOKEN`:
  - `GET /openapi.json` returned an OpenAPI `3.1.0` document with path `/movies/{id}`.
  - `GET /movies/abc` returned `400` from `HttpApiSchemaError: Params`.
  - `GET /movies/550` returned `503` with the encoded `TmdbError` (TMDB answered `401`).
  - `POST /rpc` with a JSON `Request` envelope returned `200` and an encoded `Exit` `Failure` that holds `TmdbError`.
- Bundle sizes and the TMDB generator run are local measurements, described in their sections.

## Open questions and gaps

- No primary source recommends HttpApi or RPC for internal app-to-server calls. The comparison above lists documented capabilities only.
- No primary source describes Preact. Whether `@effect/atom-react` works under `preact/compat` with the standalone `scheduler` package is untested.
- No official TanStack Query integration or example exists. The `runPromise(effect, { signal })` pattern is inferred from `RunOptions`.
- No official bundle sizes exist beyond the 7.1 kB minimal program. Sizes for Schema, HttpClient, Atom and RPC programs here are local and toolchain-dependent.
- No primary source declares a browser support matrix. Chromium 94 findings come from a static grep of `dist` and an esbuild lowering diff, not a run on webOS.
  - Other feature-detection gaps may exist outside the token list searched: `structuredClone`, `findLast`, `toSorted`, `at`, `Object.groupBy`, `Promise.withResolvers`, `WeakRef`, `FinalizationRegistry`, `Symbol.dispose`, `AbortSignal.any`/`timeout`, `URL.canParse`, `Array.fromAsync`, `isWellFormed`, base64, `Intl.Segmenter`, Set methods, `RegExp.escape` and others.
- The `oxlint-tsgolint@7.0.2007` pinned here is not in the tsgo 0.74.1 support list. Not tested.
- No primary source gives guidance on service granularity or on folder layout by feature or domain beyond the fixtures' `api/`, `domain/` and `server/` split.
- `@effect/openapi-generator` has no operation filter. Whether a future version will expose `excludeAnnotations` or `closeObjects` in the CLI is unknown.
- `Schema.Defect()` sends `name` and `message` of upstream errors to clients. No primary source discusses redacting defects at the HttpApi or RPC boundary.

[smol]: https://github.com/Effect-TS/effect-smol/blob/3a1128c7684e04d34d9f541f77adaac38a513056/README.md
[rel40]: https://effect.website/blog/releases/effect/40
[rel41]: https://effect.website/blog/releases/effect/41
[blog-agents]: https://effect.website/blog/the-one-weird-git-trick-that-makes-coding-agents-more-effect-ive/
[npm-effect]: https://www.npmjs.com/package/effect
[npm-effect-atom]: https://www.npmjs.com/package/@effect-atom/atom
[npm-eslint]: https://www.npmjs.com/package/@effect/eslint-plugin
[readme-lts]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/README.md#long-term-support
[readme-req]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/README.md#requirements
[readme-packages]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/README.md#packages
[mig-versioning]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/MIGRATION.md#versioning
[mig-consolidation]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/MIGRATION.md#package-consolidation
[mig-unstable]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/MIGRATION.md#L40-L69
[mig-bundle]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/MIGRATION.md#L71-L75
[mig-index]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/MIGRATION.md#migration-guides
[mig-services]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/services.md
[mig-services-use]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/services.md#effecttag-accessors--contextservice-with-use
[mig-services-make]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/services.md#effectservice--contextservice-with-make
[mig-services-naming]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/services.md#L196-L199
[mig-services-ref]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/services.md#references-services-with-defaults
[mig-memo]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/layer-memoization.md
[mig-runtime]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/runtime.md
[mig-schema]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/schema.md
[map-machine]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L462
[map-otel]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L479-L488
[map-either]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L684
[map-ratelimiter]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L717
[map-bun-idle]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L6481
[map-fetch]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L6815-L6817
[map-httpapp]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L7215-L7227
[map-router]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L7449-L7463
[map-vitest]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L8965-L8967
[map-taggedenum]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L9881-L9885
[map-catchall]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L10197
[map-effect-either]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L10251
[map-jsonschema]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L11852-L11892
[map-layer-scoped]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/migration/v3-to-v4.md?plain=1#L12020
[cl-servicemap]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/CHANGELOG.md?plain=1#L6363
[cl-unstable]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/CHANGELOG.md?plain=1#L2500
[llms]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/LLMS.md
[llms-gen]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/LLMS.md#writing-effect-code
[llms-schema]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/LLMS.md#defining-schemas-and-domain-models
[llms-services]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/LLMS.md#writing-effect-services
[llms-errors]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/LLMS.md#error-handling
[llms-integration]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/LLMS.md#integrating-effect-into-existing-applications
[llms-observability]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/LLMS.md#observability
[ex-layer-composition]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/01_effect/03_services/20_layer-composition.ts
[ex-layer-unwrap]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/01_effect/03_services/20_layer-unwrap.ts
[ex-reason-errors]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/01_effect/04_errors/20_reason-errors.ts
[ex-run-main]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/01_effect/06_running/10_run-main.ts
[ex-layer-launch]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/01_effect/06_running/20_layer-launch.ts
[ex-managed-runtime]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/04_integration/10_managed-runtime.ts
[ex-otlp]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/08_observability/20_otlp-tracing.ts
[ex-layer-tests]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/09_testing/20_layer-tests.ts
[ex-httpclient]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/50_http-client/10_basics.ts
[ex-httpapi]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/51_http-server/10_basics.ts
[ex-httpapi-test]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/51_http-server/20_testing.ts
[ex-httpapi-fixtures]: https://github.com/Effect-TS/effect/tree/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/51_http-server/fixtures
[ex-users-api]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/51_http-server/fixtures/api/Users.ts
[ex-user-errors]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/51_http-server/fixtures/domain/UserErrors.ts
[ex-users-server]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/ai-docs/src/51_http-server/fixtures/server/Users.ts
[ex-rpc-schemas]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/platform/browser/test/fixtures/rpc-schemas.ts
[ex-rpc-e2e]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/platform/node/test/fixtures/rpc-e2e.ts
[src-rpc-test]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/platform/node/test/RpcServer.test.ts#L40-L105
[schema-perf]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/SCHEMA.md#runtime-performance
[schema-compilers]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/SCHEMA.md#experimental-schema-compilers
[schema-brand]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/SCHEMA.md#branding
[schema-taggederror]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/SCHEMA.md#taggederror
[schema-serialization]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/SCHEMA.md#serialization
[schema-jsonschema]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/SCHEMA.md#json-schema
[schema-tanstack-form]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/SCHEMA.md#tanstack-form
[httpapi-overview]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/HTTPAPI.md#overview
[httpapi-toc]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/HTTPAPI.md
[httpapi-errors]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/HTTPAPI.md#error-handling
[src-config]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/CONFIG.md
[src-effect-pkg]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/package.json#L28-L31
[src-tsconfig]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/tsconfig.base.json#L10-L11
[src-tsconfig-plugin]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/tsconfig.base.json#L33-L40
[src-layer]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/Layer.ts
[src-managed-runtime]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/ManagedRuntime.ts#L120-L210
[src-run-options]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/Effect.ts#L9600-L9620
[src-schema-taggederror]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/Schema.ts#L17758
[src-schema-defect]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/Schema.ts#L9366
[src-standard-schema]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/Schema.ts#L1340-L1422
[src-data]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/Data.ts#L641-L644
[src-match]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/Match.ts
[src-url-canparse]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/SchemaTransformation.ts#L1604-L1627
[src-wellformed]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/String.ts#L471
[src-base64]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/internal/base64.ts#L31
[src-httpclient]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpClient.ts
[src-http-timeout]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpClient.ts#L1100-L1150
[src-http-ratelimit]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpClient.ts#L1175-L1330
[src-http-finreg]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpClient.ts#L2329
[src-http-tracer]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpClient.ts#L2240-L2302
[src-httpclient-response]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpClientResponse.ts
[src-fetch]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/FetchHttpClient.ts
[src-fetch-any]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/FetchHttpClient.ts#L140-L180
[src-router]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpRouter.ts
[src-static]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http/HttpStaticServer.ts
[src-openapi]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/http-api/OpenApi.ts#L312
[src-ratelimiter]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/persistence/RateLimiter.ts
[src-rpc-index]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/rpc/index.ts
[src-rpc-server]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/rpc/RpcServer.ts#L1050-L1110
[src-rpc-client]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/rpc/RpcClient.ts#L1200-L1240
[src-rpc-serialization]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/rpc/RpcSerialization.ts#L655-L720
[src-rpc-exit]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/rpc/Rpc.ts#L1200-L1215
[src-rpc-client-error]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/rpc/RpcClientError.ts
[src-atom]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/reactivity/Atom.ts
[src-atom-family]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/reactivity/Atom.ts#L1439
[src-atom-kvs]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/reactivity/Atom.ts#L2327
[src-atom-test]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/test/reactivity/Atom.test.ts#L298-L345
[src-atom-registry]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/reactivity/AtomRegistry.ts
[src-atom-rpc]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/reactivity/AtomRpc.ts
[src-reactivity]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/reactivity/Reactivity.ts
[src-reactivity-index]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/reactivity/index.ts
[src-atom-react-pkg]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/atom/react/package.json#L62-L66
[src-atom-hooks]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/atom/react/src/Hooks.ts
[src-atom-scheduler]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/atom/react/src/RegistryContext.ts#L15-L28
[src-observability]: https://github.com/Effect-TS/effect/tree/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/observability
[src-devtools]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/devtools/DevTools.ts
[src-testclock]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/effect/src/testing/TestClock.ts#L589-L703
[src-bun-server]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/platform/bun/src/BunHttpServer.ts
[bun-readme]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/platform/bun/README.md
[src-browser]: https://github.com/Effect-TS/effect/tree/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/platform/browser/src
[browser-readme]: https://effect.website/docs/v4/api/platform-browser
[otel-readme]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/opentelemetry/README.md
[vitest-readme]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/vitest/README.md
[src-vitest-pkg]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/vitest/package.json#L52-L55
[src-vitest-internal]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/vitest/src/internal/internal.ts#L68
[src-openapigen-main]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/tools/openapi-generator/src/main.ts
[src-openapigen]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/tools/openapi-generator/src/OpenApiGenerator.ts
[src-openapigen-options]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/tools/openapi-generator/src/OpenApiGenerator.ts#L150-L179
[src-openai-codegen]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/ai/openai/codegen.yaml
[src-openai-generated]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/ai/openai/src/Generated.ts
[src-ai-codegen]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/tools/ai-codegen/src/Generator.ts
[src-bundle-readme]: https://github.com/Effect-TS/effect/blob/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/tools/bundle/README.md
[src-bundle-fixtures]: https://github.com/Effect-TS/effect/tree/3260f0d3535bf9c711e131a8d25c626f6de44580/packages/tools/bundle/fixtures
[docs-services]: https://effect.website/docs/v4/requirements-management/services/
[docs-layers]: https://effect.website/docs/v4/requirements-management/layers/
[docs-errors]: https://effect.website/docs/v4/error-management/two-error-types/
[docs-guidelines]: https://effect.website/docs/v4/code-style/guidelines/
[docs-jsonschema]: https://effect.website/docs/v4/schema/json-schema/
[docs-tracing]: https://effect.website/docs/v4/observability/tracing/
[docs-testclock]: https://effect.website/docs/v4/testing/testclock/
[tsgo-readme]: https://github.com/Effect-TS/tsgo/blob/e95239a36eb878abcc193786811f4515d5881017/README.md
[tsgo-linter]: https://github.com/Effect-TS/tsgo/blob/e95239a36eb878abcc193786811f4515d5881017/README.md#lsp-based-linter
[tsgo-rules]: https://github.com/Effect-TS/tsgo/blob/e95239a36eb878abcc193786811f4515d5881017/README.md#diagnostic-status
[tsgo-options]: https://github.com/Effect-TS/tsgo/blob/e95239a36eb878abcc193786811f4515d5881017/README.md#plugin-options
[tsgo-oxlint]: https://github.com/Effect-TS/tsgo/blob/e95239a36eb878abcc193786811f4515d5881017/docs/README.md
[ls-readme]: https://github.com/Effect-TS/language-service/blob/cb91d700a10e86de46d57b94261d4dcc9c92fc20/README.md
[ls-cli]: https://github.com/Effect-TS/language-service/blob/cb91d700a10e86de46d57b94261d4dcc9c92fc20/README.md#effect-language-service-cli
[mdn-any]: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/any_static#browser_compatibility
[mdn-canparse]: https://developer.mozilla.org/en-US/docs/Web/API/URL/canParse_static#browser_compatibility
[repo-tooling]: ../../packages/tooling/package.json#L21-L26
[repo-root]: ../../package.json#L44
