# homescreen

A personal dashboard for an LG webOS TV, initially targeting an LG C3.
Native Preact, TypeScript, preact-iso, and Preact Query power the UI.
Bun runs development tools and the Hono media server, not the TV.

## Development

Install Bun 1.4.4. Run commands from the repository root:

```sh
bun install --frozen-lockfile
bun run dev
bun run build
bun run quality
```

For live media, put `TMDB_API_ACCESS_TOKEN` in the ignored root `.env` file.
`bun dev` starts the UI at `http://127.0.0.1:3001/` and the media API on loopback port 3002.
Use `PORT` and `MEDIA_PORT` to change those ports.
Reload the browser to rebuild UI changes. The server watches its source.
`bun run app-server:start` starts only the media server.

Open `apps/tv/dist/index.html` after building to preview the fixed-file shell and launcher.
Movie and TV content requires the media server through the development UI.
Logical routes use the entry document's query parameter, such as `?route=%2Fsettings`.
TV packaging, deployment, physical navigation, and Home-button interception remain unverified.
There is no implemented household-control integration.

The five workspaces are `apps/tv`, `apps/server`, `packages/contracts`, `packages/tsconfig`, and `packages/tooling`.
Each owns its dependencies and TypeScript configuration.
Shared dependency versions live in the root catalog; internal dependencies use `workspace:*`.

## Media server

`apps/server/src/main.ts` owns the chained Hono routes and is the only server runtime entry point.
It serves the UI's discovery, movie catalog, and film-details needs.
The browser uses inferred Hono RPC types without a second schema or validation layer.
TMDB credentials, endpoint selection, aggregation, and normalization stay on the server.

| Request                 | Purpose                                                               |
| ----------------------- | --------------------------------------------------------------------- |
| `GET /media/catalog`    | Trending or popular movie cards                                       |
| `GET /media/discovery`  | Categorized media and official trailers                               |
| `GET /media/movies/:id` | Film metadata, cast, trailers, and regional watch listings            |
| `GET /media/tv/:id`     | Series metadata, cast, seasons, trailers, and regional watch listings |

The development UI proxies these reads so browser requests stay same-origin.
Film watch listings support US, GB, and CA.
Media failures show a retry panel. The homepage keeps Your apps available.
There is no offline media mode or bundled catalog.
The homepage cycles through Trending Today every ten seconds, once the next title's details are ready.
The server does not cache results. Preact Query owns browser caching.
Better Fetch uses native fetch with a timeout and generated Zod validation.
The server is intended for local development, not unauthenticated LAN deployment.

## TMDB schemas

```sh
bun run media-api:generate
```

`packages/tooling/src/media-api/orval.config.ts` configures Orval's Zod 4 output.
The pinned v3 and v4 OpenAPI documents produce one schema file per version under `packages/contracts/src/tmdb/`.
`operation-model.ts` corrects known upstream schema inaccuracies, including nullable artwork, fractional ratings, and malformed JSON bodies.
Response defaults never invent missing upstream values.
`generate.ts` adds Better Fetch registrations for consumed operations and formats the output.
Generated schemas do not expose additional app-server routes.

Account, movie favorites, ratings, and watchlist previews use hardcoded UI data:

```sh
bun run dev:preview
```

Open the printed file URL. Preview edits live in component state and reset on reload.
These features make no data requests; they can adopt localStorage later.
The ordinary movie and TV screens use only server data.
Feature modules own Query policy for live server data; generated code contains no hooks or app cache policy.

## Checks

`bun run quality` runs runtime-version, formatting, lint, type, isolated app-test, build, and browser checks.
Use `bun run test <test-path>` for a targeted test.
Tests cover application rules and user behavior, not environment parsing, frameworks, generated schemas, or tooling internals.
Installation and type checking emit the server's type-only RPC declarations.

Browser checks need Chromium, D-Bus session tools, and `ps`.
The Nix development shell supplies the system tools; Bun is installed separately.
Use `BUN_CHROME_PATH` to select Chromium.
Tests use disposable profiles with browser security enabled.
Evidence stays outside Git under the printed `/tmp/opencode/homescreen-browser-*` directory.
Desktop browser results do not establish physical-TV compatibility.

## Contributing

Read [CODING_STANDARDS.md](CODING_STANDARDS.md) and [AGENTS.md](AGENTS.md).
Architectural decisions live under [docs/adr/](docs/adr/).
