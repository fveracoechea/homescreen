# TMDB schema architecture research

Historical research, not current implementation guidance.
Checked against Orval 8.48.0 source and the repository's installed packages on 2026-11-15.
This research installed no dependencies and changed no runtime implementation.
At that date, the repository's installed Intent reported no intent-enabled packages.

For current ownership and verification, read [TMDB ownership](../../README.md#tmdb-ownership) and [media contract verification](../../README.md#media-contract-verification).
The approved implementation spec is [issue #60](https://github.com/fveracoechea/homescreen/issues/60).
[ADR-0008](../adr/0008-generate-schema-first-media-contracts.md) and [ADR-0009](../adr/0009-inject-msw-at-the-http-seam.md) record the accepted schema and mock policies.

The remaining sections preserve the dated evidence and proposals, including options that were not adopted.
Dependency claims below describe the research checkout, not today's installation.
Orval and MSW now belong to the [tooling workspace manifest](../../packages/tooling/package.json).
Resolve shared versions through the [root catalog](../../package.json), rather than copying this snapshot's versions.
The old `tools/` and `src/` locations predate the workspace split.
Current generation lives under `packages/tooling/src/media-api/`; the complete inventory stays under `apps/tv/src/modules/media-api/`.
Server execution belongs to `Tmdb`, not the proposed browser `MediaApi` transport.
Account-flow proposals below do not authorize live Recommendations traffic.

## Confirmed planning inputs

Custom generation scripts belong under `tools/`, and generated API code belongs under `src/modules/media-api/`.
The `MediaApi` capability name distinguishes shared transport and contracts from the `Movie` feature.
Query-option helpers accept one required object with an optional `select` field.
Use paginated results; the proposed `limit: 20` call was illustrative, not a pagination requirement.
Account queries use the currently signed-in TMDB user and keep account IDs and tokens out of component inputs.
Decide between direct browser requests and companion-held credentials after the schema-generation spike.
MSW is required for the initial app-development scope, with real Better Fetch and Query behavior behind mocked HTTP responses.
Focus TDD on app behavior and Better Fetch failure handling, not exhaustive third-party library or real-network tests.
These inputs come from the user's clarifications during this research, not the upstream API contracts.

## Recommendation

Generate Zod contracts for all 173 real TMDB operations from pinned v3 and v4 documents.
Apply explicit, tested upstream-contract overlays before generation.
Keep Better Fetch transport policy and feature-level Preact Query options handwritten.
Keep custom generation scripts under `tools/media-api/`, not browser source directories.

**Orval cannot directly combine its per-operation output modes with its Zod client or a custom client.**
Its 8.48.0 writer rejects both combinations, despite supporting per-operation files for several HTTP clients.
The best candidate is `mode: "tags"` with one synthetic tag per operation, plus `fileExtension: ".generated.ts"`.
This produces one operation contract per file without splitting or parsing generated TypeScript.
Use separate v3 and v4 output directories and version-qualified operation identities.
Prove this arrangement with a small generation test before adopting it. [Output reference][orval-output] [Writer restriction][orval-operation-writer] [Tag writer][orval-tag-writer]

A custom Orval client can reuse its Zod generator and append Better Fetch route contracts from the same operation metadata.
There is no built-in Better Fetch generator and no public structured map of the Zod generator's allocated export names.
The adapter therefore needs a pinned naming contract and generation tests, not a claim of zero maintenance. [Custom client API][orval-output] [Generator types][orval-types] [Zod implementation][orval-zod-source]

## Repository constraints

- Installed versions are Better Fetch 1.3.3, Zod 4.6.7, Preact Query 5.107.1, Preact 11.2.0, and Bun 1.4.4.
  Orval and MSW were not installed in the research checkout. [Current tooling manifest](../../packages/tooling/package.json)
- Boundary types must come from schemas.
  Do not generate React hooks or add independent handwritten response interfaces. [Coding standards](../../CODING_STANDARDS.md)
- Feature imports use `main.ts` or `schemas.ts` entry points.
  A generated operation contract is not a public feature API. [Coding standards](../../CODING_STANDARDS.md)
- `Launcher.UI.Favorites` owns desktop-local application shortcuts, including their localStorage format and ordering.
  TMDB account movie favorites are remote account data, not launcher shortcuts.
  Keep their state, cache keys, schemas, and public feature APIs separate. [Desktop-local favorites](../desktop-ui.md)
- ADR-0005 requires strict contracts for the bounded companion status API.
  It does not establish that arbitrary third-party TMDB responses reject every unknown field.
  A TMDB response strictness policy needs an explicit choice. [ADR-0005](../adr/0005-share-strict-status-schemas-over-bounded-http.md)
- ADR-0004 requires classic-script fixed-file output and eager product routes.
  It permits only `useSyncExternalStore` from Preact compat. [ADR-0004](../adr/0004-build-the-desktop-preview-for-fixed-file-loading.md)
- The installed native Preact package has no root `Suspense` export.
  A named `Suspense` import from `preact/compat` needs a narrow ADR and boundary-guard update.
  This does not justify React APIs or a compat renderer alias. [Current boundary guard](../../packages/tooling/src/lint/boundaries.ts)

## TMDB source quality

These findings include a recursive audit of the official [v3 JSON][tmdb-v3] and [v4 JSON][tmdb-v4].
The documentation indexes, [v3 llms.txt][tmdb-llms] and [v4 llms.txt][tmdb-v4-llms], help discover documentation but omit operations.
Use the full JSON documents as the coverage inventory, not either documentation index.

| Finding                                                                                                                               | Consequence                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| v3 has 152 operations; v4 has 22, including `POST /` with `operationId: getting-started`.                                             | Cover 173 real operations and record the one placeholder exclusion.                                                         |
| Neither document assigns operation tags.                                                                                              | `mode: "tags"` needs a deliberate synthetic-tag transform. Raw tags cannot organize operations by feature.                  |
| Operation IDs overlap across versions, including `list-details`, `list-create`, and `account-lists`.                                  | Namespace identities, generated files, schema names, and cache keys by API version.                                         |
| v3 has 1,139 object schemas but only 11 `required` lists; v4 has 47 objects and eight lists.                                          | Inferred properties remain optional unless an evidenced overlay changes the contract.                                       |
| The movie-details response has no required properties.                                                                                | `title` honestly infers as `string \| undefined`, not `string`.                                                             |
| Neither document declares `nullable` in schema declarations.                                                                          | Do not assume generated validators accept real-world nulls. Audit JSON Schema null unions separately when upgrading inputs. |
| Twelve v3 and eight v4 request bodies describe `{ RAW_BODY: string }` with `format: json`. Their examples contain actual JSON fields. | Raw generation produces incorrect mutation inputs. Repair each supported body through an evidenced overlay.                 |
| `PUT /4/list/{list_id}/items` lacks its path parameter declaration.                                                                   | A path placeholder is not enough to generate its validator. Add the verified parameter to the effective contract.           |
| The v4 list-delete path is `/4/{list_id}`.                                                                                            | Treat the route as unresolved. Do not guess a replacement.                                                                  |
| `GET /4/list/{list_id}/clear` deletes list contents.                                                                                  | Classify it as a mutation despite its HTTP method. Never prefetch or automatically retry it.                                |
| v3 favorite-list queries expose `page`, `language`, and `sort_by`, not `limit`.                                                       | A feature helper must not invent an upstream `limit` parameter.                                                             |

The [list-delete reference][tmdb-list-delete] repeats `/4/{list_id}`.
It does not corroborate a corrected route.
Resolve this with upstream confirmation or a safe, non-destructive verification method.
The [list-clear reference][tmdb-list-clear] confirms the destructive GET.
The [update-items reference][tmdb-update-items] supports the missing-parameter finding.

Pin the raw downloads with their source URLs, retrieval date, and content hashes.
Generation should read local snapshots without remote fallbacks or automatic network updates.
Keep overlays separate from the raw documents and apply them deterministically before Orval validation.
Orval's `input.override.transformer` runs before validation and supports this repair stage. [Input reference][orval-input]

An overlay should name its version, operation identity, exact schema location, evidence, and expected original value.
Fail generation when that original value changes, so an upstream correction cannot silently retain an obsolete patch.
Test corrected examples and counterexamples through the generated validators.
Do not make all properties required, add nullable everywhere, or replace generated schemas at runtime.
Missing `required` and missing null support are separate contract questions.
Examples establish examples, not a universal guarantee that every field is always present.

Keep an operation coverage ledger keyed by version, method, and source path, with original operation IDs retained.
Record generated filename, schema locations present, success statuses, behavior classification, overlays, and unresolved defects.
Require exactly 152 v3 operations and 21 real v4 operations, with no silent skips or duplicate route identities.
Record `POST /` as the excluded v4 documentation placeholder.
A blocked contract still belongs in the ledger; coverage must not imply that every operation is safe to expose.

## Actual Orval output modes

Orval's latest published version at research time is 8.48.0.
Its manifest declares Node `>=22.18.0`; this is not evidence that its complete CLI works under Bun 1.4.4.
Run the chosen generation command with Bun during the later compatibility test. [Published manifest][orval-package]

| Mode                    | Actual layout and limitation                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `single`                | One implementation file, not one file per operation.                                                                     |
| `split`                 | Implementation, schemas, and mocks split by artifact kind, not by operation.                                             |
| `tags`                  | One implementation file per tag. Works as one operation per file only when every operation has its own synthetic tag.    |
| `tags-split`            | A directory per tag with split artifact files. Not intrinsically per operation.                                          |
| `tags-operations`       | One operation file per tag directory. Supported only for `react-query`, `svelte-query`, `vue-query`, `swr`, and `fetch`. |
| `tags-operations-split` | Operation implementation and associated schema files per tag directory, with the same client restriction.                |

There is no `mode: "operations"`.
Both `tags-operations` modes reject `client: "zod"` and function-form custom clients.
The restriction is explicit in `assertClientSupportsTagsOperations`; a custom generator cannot opt into these writers through configuration. [Output reference][orval-output] [Writer source][orval-operation-writer]

`fileExtension: ".generated.ts"` changes implementation artifact filenames.
`schemaFileExtension` controls separately emitted model artifacts; it does not make operation files by itself.
`schemas` concerns model output, and `operationSchemas` concerns a separate directory for operation-derived types.
Neither option means one complete operation contract per file. [Output reference][orval-output]

Two supported candidates remain:

1. Add one unique, stable synthetic tag per operation and use `tags` with `indexFiles: false`.
   Run once per API version, with the custom schema-contract client.
   Keep the synthetic grouping separate from product feature ownership.
2. Create one `single` Orval project per operation, using `input.filters.operationIds` and an explicit target filename.
   This avoids synthetic tags but repeats project parsing and validation work.
   Generate the project list from the pinned inventory, not a handwritten list of 173 operations. [Filters][orval-input]

Prefer the first candidate if its generation test passes.
The file can contain that operation's Zod validators and a route registration descriptor.
Do not generate request functions, query hooks, or application feature APIs.
There is another custom-client caveat.
Orval recognizes only the string clients `zod`, `effect`, and `valibot` as schema-validator clients.
A function-form wrapper also enters ordinary TypeScript model emission, even with `schemas: false`.
Stage generation and publish only the intended contract artifacts if that wrapper remains the chosen approach.
An alternative keeps `client: "zod"` and appends registrations from the effective-spec ledger after generation.
That tool can use known filenames and symbols without parsing generated source.
Neither workaround is implemented or proven here. [Writer dispatch][orval-write-specs]
`clean: true` wipes owned target and schema directories, including handwritten files.
Use dedicated generated directories and keep `main.ts`, transport, overlays, and scripts outside them. [Clean behavior][orval-output]

## Zod configuration and semantics

Orval supports the installed Zod major.
Pin `override.zod.version: 4`, rather than relying on automatic detection.
`variant: "classic"` imports `zod`; `variant: "mini"` imports `zod/mini` and uses functional constructors.
Mini requires Zod 4 and is a candidate for the TV bundle, not a measured bundle-size result. [Zod guide][orval-zod]

The exact location keys are singular `param`, `query`, `header`, `body`, and `response`.
There are no `generate.params`, `generate.headers`, or `generate.output` switches. [Zod types][orval-types]

| Setting                                       | Verified default        | Proposed policy                                                                                                 |
| --------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `generate.{param,query,header,body,response}` | Every value is `true`.  | Set all explicitly so configuration states the contract. Absent source locations still produce no validator.    |
| `strict.{param,query,header,body,response}`   | Every value is `false`. | Consider strict params, query, and bodies. Choose response and header behavior deliberately.                    |
| `coerce.{param,query,header,body,response}`   | Every value is `false`. | Keep all false for a typed outbound client unless an operation has an evidenced need.                           |
| `generateEachHttpStatus`                      | `false`.                | Prefer true for complete status-schema coverage, with an explicit success-output selection policy.              |
| `generateReusableSchemas`                     | `false`.                | Keep false for the initial adapter so operation export naming does not collide with imported component schemas. |
| `generateCompanionTypes`                      | `false`.                | Optional convenience. Any emitted aliases must remain `zod.input` and `zod.output` projections.                 |
| `useBrandedTypes`                             | `false`.                | Keep false unless a concrete feature requires nominal identity.                                                 |

Defaults come from Orval's [normalization source][orval-options] and [Zod types][orval-types].
Strictness rejects unknown keys; it does not make declared optional properties required.
With non-strict object output, Zod normally strips unknown properties.
Source `additionalProperties` affects whether Orval emits ordinary, strict, or loose objects, so inspect generated behavior rather than treating `strict: false` as passthrough. [Zod generator][orval-zod-source] [Zod objects][zod-api]

Do not copy a server-side query-coercion example into this outbound client.
Better Fetch accepts numeric params and query values before serializing them.
Zod coercion widens input types and can hide invalid caller data.
In particular, JavaScript boolean coercion treats the string `"false"` as true. [Better Fetch serializer][better-source] [Zod coercion][zod-api]

Orval turns schema `default` values into Zod defaults.
Those defaults affect runtime parsed values and can make `z.input` and `z.output` differ.
The checked Zod options expose no general `useDefaults: false` switch.
If a documented response default must not synthesize missing data, remove it through a justified upstream-contract overlay.
Do not silently replace it with handwritten runtime parsing. [Default emission][orval-zod-source] [Zod defaults][zod-api]

Query defaults need particular care.
Normalize defaults before building the feature query key, then send the same effective values in the request.
Otherwise `{}` and `{ page: 1 }` can create different cache entries for the same effective request.
A query validator containing only optional fields is still an object validator.
Better Fetch requires a `query` option unless the validator itself accepts `undefined`; either pass `{}` or deliberately generate an optional wrapper.
Do not confuse optional fields with an optional options object. [Version-pinned inference][better-types]

With `generateEachHttpStatus: false`, Orval selects `200`, then `2XX`/`2xx`, then another 2xx status excluding `204`/`205`, then `204`/`205`.
It does not generate a union of every documented success response by default.
With true, exports use status-qualified names such as `<Operation>200Response`.
Better Fetch's single `output` validator cannot select a schema by HTTP status on its own.
Use the one successful schema when unambiguous, or an explicit success union where that is semantically sound.
Status-correlated result types need additional transport design; a payload union does not provide that correlation. [Response generation][orval-zod-source]

## Custom schema-contract generator

The supported extension is `output.client: (clients) => ClientGeneratorsBuilder`.
Its per-operation `client` callback receives `GeneratorVerbOptions` and `GeneratorOptions`.
Metadata includes `verb`, `route`, `pathRoute`, `operationId`, `operationName`, `typeName`, body, params, query params, headers, and responses.
It also includes `originalOperation` and the parsed specification context.
The adapter can delegate validator rendering to `clients.zod.client` and append a route descriptor from that metadata. [Custom client docs][orval-output] [Types][orval-types] [Client invocation][orval-client-source]

Generate, in each operation module, a literal method-qualified Better Fetch route key and a descriptor that references its validators.
Map OpenAPI path placeholders `{movie_id}` to Better Fetch segments `:movie_id`.
For example, a v3 movie-details contract uses `@get/3/movie/:movie_id`, with the public feature mapping `id` to `movie_id`.
Use the actual wire method even for operations classified as mutations.
Preserve literal keys and schema inference instead of annotating all descriptors as a broad `FetchSchema` map.

| OpenAPI location  | Orval export pattern with reusable schemas disabled             | Better Fetch registration            |
| ----------------- | --------------------------------------------------------------- | ------------------------------------ |
| Path parameters   | `<PascalTypeName>Params`                                        | `params`                             |
| Query parameters  | `<PascalTypeName>QueryParams`                                   | `query`                              |
| Header parameters | `<PascalTypeName>Header`                                        | `headers`                            |
| Request body      | `<PascalTypeName>Body`                                          | `input`, passed by callers as `body` |
| Success response  | `<PascalTypeName>Response` or status-qualified response exports | `output`                             |

These patterns come from the pinned [Zod generator][orval-zod-source], not from its general custom-client interface.
The public `generateZod` result contains implementation text, imports, and mutators, not a schema-export registry.
`generateZodSections` exposes rendered request and response blocks, not allocated symbol metadata.
Reusable component references can rename colliding wrappers or omit pure-reference wrappers.
Do not promise that a generic adapter can discover arbitrary export names without following generator conventions.

For the initial adapter, keep reusable schemas disabled and fix the naming configuration.
Derive references from `typeName`, location presence, and documented statuses, using the same pinned naming helpers.
Add compile-and-execute generation tests for omitted locations, arrays, optional bodies, headers, multiple statuses, empty responses, and name collisions.
Fail on unsupported shapes rather than emitting an unchecked assertion.
If this grows complex, request an upstream structured export manifest rather than parsing TypeScript or duplicating Orval's renderer.

The `extraFiles` callback receives all `GeneratorVerbOptions` and can emit a literal registry or coverage artifact.
The optional `operationManifest` also emits method/path/parameter metadata without parsing generated source.
Its `OperationTypes` map is omitted for the Zod client and Zod schemas, and it contains no runtime-validator references.
It is useful for auditing routes, not a complete Better Fetch schema adapter. [Manifest docs][orval-output] [Extension types][orval-types]

## Better Fetch 1.3.3 limits

Installed declarations support Standard Schema validators for `input`, `params`, `query`, `headers`, and `output`.
They infer request types from each schema's input and response types from its output.
This is compatible in principle with both classic Zod 4 and Zod Mini through Standard Schema.
Verify the final generated variant with the installed compiler and runtime. [Version-pinned declarations][better-types] [Fetch schema docs][better-schema]

- `createSchema(routes, { strict: true })` constrains route keys at compile time.
  It does not reject an unknown route at runtime; the installed plugin continues without a matching schema.
- Missing body and query schemas fall back to permissive inference in the underlying client.
  A raw Better Fetch export does not prove that every unsupported option is forbidden.
- Callers can pass transport controls such as `disableValidation`, `baseURL`, plugins, and custom fetch implementations.
  Keep those controls private if the public module promises validated, fixed-origin requests.
- Input and successful response parsing execute at runtime.
  The installed non-2xx branch does not validate error payloads against `defaultError`; that option supplies type inference.
  Do not describe errors as runtime-validated without an explicit error-validation policy.
- Header validation normalizes supplied names to lowercase and replaces the header map with parsed values.
  A stripping header schema can remove authorization; a strict schema can reject transport-owned headers.
  Lowercase source header names in the effective contract and test the centralized auth-header policy.
- OpenAPI security schemes are not ordinary header parameters.
  Orval's Zod parameter generation reads declared path/query/header parameters, not synthesized bearer credentials.
- Better Fetch serializes arrays as repeated query keys and non-string scalar values with JSON serialization.
  Audit required TMDB serialization against the effective spec; do not assume it implements every OpenAPI `style`/`explode` combination.
- Empty responses need a compatibility test.
  Orval can emit `zod.void()`, whereas Better Fetch parses successful response text before output validation.
  Do not assume an empty wire body becomes `undefined`.

These limits follow the research installation's types and implementation.
Those published artifacts remain available as [version-pinned types][better-types] and [runtime source][better-source].
The then-existing `src/modules/home-control/client.ts` separated a restricted public call from the underlying Better Fetch client.
That pre-workspace location is retired; current server TMDB execution is linked in the ownership guidance above.
Reuse that ownership principle, not its status-specific restrictions.

## Feature query options and authentication

The desired public call remains handwritten, for example `Movie.$.details({ id, select })`.
It should return `queryOptions`, not execute a request during option construction.
Let the generated output schema infer the query function result.
Make `select` generic over that result, so a selected title or view model changes the inferred consumer result without assertions.
Keep selector functions out of query keys and keep unselected validated data in the shared cache.
The installed Preact Query adapter exposes `queryOptions`, `useSuspenseQuery`, and `useSuspenseQueries`.

Include version, operation identity, all request-affecting inputs, and account identity where relevant in cache keys.
Do not put bearer tokens into keys, logs, fixtures, or committed generated source.
Clear or partition account data when authentication changes.
Classify reads and mutations explicitly rather than deriving behavior solely from the HTTP verb.

Suspense reads cannot promise cancellation on unmount.
The installed `useSuspenseQuery` documentation excludes `enabled`, `placeholderData`, and `throwOnError`, and warns that cancellation does not work.
Multiple suspense reads in one component can waterfall.
Use `useSuspenseQueries` or prefetching where reads are independent, without prefetching destructive GET operations. [Suspense query reference][query-suspense] [Suspense queries reference][query-suspense-queries]

TMDB's application API Read Access Token works as a bearer token for both v3 and v4.
That does not authorize all user operations.
The v4 user flow obtains a request token, user approval, and then a user access token.
Do not conflate numeric v3 `account_id` with string v4 `account_object_id`.
Keep application-token and user-session policy distinct in handwritten transport configuration. [Application auth][tmdb-app-auth] [User auth][tmdb-user-auth]

`append_to_response` adds dynamic response fields beyond the base operation schema.
Do not promise inferred appended fields from a freeform string.
Initially omit freeform append strings from public feature helpers, or defer them until known combinations have explicit composition schemas.
Strict base responses reject these fields; stripping responses discard them. [Append documentation][tmdb-append]

## MSW feasibility without random fixtures

MSW is feasible, but the runtime and selected major version matter.
The latest published MSW version at research time is 3.0.6, not version 2. [Published manifest][msw-package]
Do not assume `msw/node` intercepts Bun's native fetch.
The MSW maintainer explicitly recommends a custom network with the web fetch interceptor for Bun-like runtimes.
Reports reproduce native-fetch bypass with MSW 3 on Bun 1.4.2 and 1.4.3.
This research did not install or prove the combination on Bun 1.4.4. [Maintainer guidance][msw-bun-guidance] [No Bun entry point][msw-bun-entry] [Bun report][bun-msw]

Two candidates avoid a Node-internals assumption:

1. Use `getResponse(handlers, request)` behind Better Fetch's private `customFetchImpl` in tests.
   Throw when no handler matches rather than falling through to TMDB.
   This supports deterministic wire-boundary tests without global interception.
2. Use `defineNetwork` from `msw/experimental` with `InterceptorSource` and `FetchInterceptor` from `@mswjs/interceptors/fetch/web`.
   Enable before requests, reset handlers between tests, and disable afterward.
   This follows upstream guidance but adopts an experimental API and another pinned dependency. [getResponse][msw-response] [Custom network][msw-network]

Prefer the injected-fetch candidate for Bun contract tests unless global interception has a demonstrated need.
It does not prove behavior of real sockets, browser CORS, TLS, or cancellation.
Use the repository's loopback HTTP/TLS fixtures for those boundaries.
Treat MSW 2 as a separately tested compatibility option, not an automatic fallback or an unpinned latest install.

Orval's `mock: true` emits MSW and Faker artifacts.
Even an MSW generator alone emits randomized response factories unless configured otherwise.
`useExamples: true` is not a guarantee of complete, deterministic example-only data.
The built-in `mock.fixtures` feature still requires a Faker generator and seeds generated fake data.
That is not the requested fixture policy. [MSW guide][orval-msw] [Mock reference][orval-output]

For handler generation without Faker, Orval exposes `operationResponses: false` on its MSW generator.
The documented supported split modes then emit handler factories without generated response factories.
Handlers require explicit fixture overrides; the default response fallback becomes `undefined`.
Verify this configuration with the chosen Zod layout before adoption; do not assume all mock/layout combinations work.
In particular, Zod `schemas.mode: "single"` cannot combine with mocks. [Mock options][orval-output]

The simpler candidate is handwritten scenario handlers using generated route metadata and schema-inferred fixture types.
If full handler generation is required, emit handler factories through the same metadata-aware tool under `tools/media-api/`.
Require a concrete scenario response, with no random fallback.
Parse deterministic fixtures against the response schema, including fixtures for errors, missing fields, invalid nulls, pagination, and malformed payloads.
Use explicit HTTP status and headers for failure scenarios rather than pretending one successful-payload override tests every response.

### Browser and fixed-file delivery

Browser MSW registers a service worker and requires a separately served `mockServiceWorker.js`.
The application must await worker startup before issuing requests.
HTTP localhost and HTTPS are suitable development environments. [Browser setup][msw-browser]

Service worker registration requires HTTP(S) URLs and an appropriate same-origin secure context.
It is not a valid basis for the repository's `file://` preview or an unverified packaged webOS origin. [Service worker specification][service-worker-spec]
Do not relax browser security or change fixed-file delivery merely to make browser MSW work.
Keep optional hosted browser mocks separate from production and retain fixed-file tests with injected fetch or loopback fixtures.
An MSW hosted-browser pass does not establish webOS service worker, Fetch, Standard Schema, or Zod compatibility.

## Bundle and acceptance blockers

One operation per source file does not guarantee one operation's cost in the shipped bundle.
A single public `MediaApi` object that references every route schema can retain the entire registry.
Mini's pure annotations improve elimination opportunities but cannot remove values the application still references.
Compare production bytes and startup cost for direct operation imports, feature-scoped registrations, and a full registry.
Preserve the existing classic IIFE delivery and eager routes unless a separate decision changes them. [Zod tree shaking][orval-zod] [ADR-0004](../adr/0004-build-the-desktop-preview-for-fixed-file-loading.md)

Before implementation approval, resolve or explicitly accept these blockers:

1. Prove Orval 8.48.0 runs under Bun 1.4.4 with the synthetic-tag/custom-Zod layout.
2. Prove stable generated validator references without TypeScript source parsing, including omitted locations and status exports.
3. Repair or quarantine the known malformed request bodies and missing v4 path parameter.
4. Resolve the list-delete route without making a speculative destructive request.
5. Agree response strictness, default synthesis, null support, and required-field evidence.
6. Prove schema-backed Better Fetch inference for every declared location, including headers and empty responses.
7. Keep transport escape hatches private and define non-2xx validation honestly.
8. Test generic selector inference, version/account cache separation, and destructive-GET classification.
9. If Suspense is required, approve the narrow compat import and guard change without promising unmount cancellation.
10. Prove the chosen MSW arrangement on Bun 1.4.4, or keep deterministic loopback/injected-fetch tests without it.
11. Measure the full-registry bundle cost and verify the eventual target webOS engine.

No item above is established by generating schemas alone.

[orval-package]: https://registry.npmjs.org/orval/8.48.0
[orval-output]: https://orval.dev/docs/reference/configuration/output.md
[orval-input]: https://orval.dev/docs/reference/configuration/input.md
[orval-zod]: https://orval.dev/docs/guides/zod.md
[orval-msw]: https://orval.dev/docs/guides/msw.md
[orval-operation-writer]: https://github.com/orval-labs/orval/blob/v8.48.0/packages/core/src/writers/tags-operations-mode.ts
[orval-tag-writer]: https://github.com/orval-labs/orval/blob/v8.48.0/packages/core/src/writers/tags-mode.ts
[orval-types]: https://github.com/orval-labs/orval/blob/v8.48.0/packages/core/src/types.ts
[orval-options]: https://github.com/orval-labs/orval/blob/v8.48.0/packages/orval/src/utils/options.ts
[orval-zod-source]: https://github.com/orval-labs/orval/blob/v8.48.0/packages/zod/src/index.ts
[orval-client-source]: https://github.com/orval-labs/orval/blob/v8.48.0/packages/orval/src/client.ts
[orval-write-specs]: https://github.com/orval-labs/orval/blob/v8.48.0/packages/orval/src/write-specs.ts
[better-schema]: https://better-fetch.vercel.app/docs/fetch-schema
[better-types]: https://unpkg.com/@better-fetch/fetch@1.3.3/dist/index.d.ts
[better-source]: https://unpkg.com/@better-fetch/fetch@1.3.3/dist/index.js
[zod-api]: https://zod.dev/api
[tmdb-v3]: https://developer.themoviedb.org/v3/openapi/tmdb-api.json
[tmdb-v4]: https://developer.themoviedb.org/v4/openapi/tmdb-api.json
[tmdb-llms]: https://developer.themoviedb.org/llms.txt
[tmdb-v4-llms]: https://developer.themoviedb.org/v4/llms.txt
[tmdb-list-delete]: https://developer.themoviedb.org/v4/reference/list-delete.md
[tmdb-list-clear]: https://developer.themoviedb.org/v4/reference/list-clear.md
[tmdb-update-items]: https://developer.themoviedb.org/v4/reference/list-update-items.md
[tmdb-app-auth]: https://developer.themoviedb.org/docs/authentication-application.md
[tmdb-user-auth]: https://developer.themoviedb.org/v4/docs/authentication-user.md
[tmdb-append]: https://developer.themoviedb.org/docs/append-to-response.md
[query-suspense]: https://unpkg.com/@tanstack/preact-query@5.107.1/src/useSuspenseQuery.ts
[query-suspense-queries]: https://unpkg.com/@tanstack/preact-query@5.107.1/src/useSuspenseQueries.ts
[msw-package]: https://registry.npmjs.org/msw/3.0.6
[msw-bun-guidance]: https://github.com/mswjs/msw/issues/2811#issuecomment-6107618011
[msw-bun-entry]: https://github.com/mswjs/msw/issues/2812
[bun-msw]: https://github.com/oven-sh/bun/issues/44916
[msw-network]: https://mswjs.io/api/experimental/define-network
[msw-response]: https://mswjs.io/api/get-response
[msw-browser]: https://mswjs.io/docs/integrations/browser/
[service-worker-spec]: https://w3c.github.io/ServiceWorker/#start-register
