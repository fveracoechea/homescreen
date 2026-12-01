# homescreen

A personal dashboard for an LG webOS TV, initially targeting an LG C3.
React, TypeScript, TanStack Router, and TanStack Query power the UI.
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
`MEDIA_HOST` changes the API bind address.
Reload the browser to rebuild UI changes. The server watches its source.
`bun run app-server:start` starts only the media server.

Open `apps/tv/dist/index.html` after building to preview the fixed-file shell and launcher.
Development builds use the same-origin media API through the development UI.
Production builds use the configured remote API.
Logical routes use the entry document's query parameter, such as `?route=%2Fsettings`.
Physical-TV installation, navigation, and Home-button interception remain unverified.
There is no implemented household-control integration.

The five workspaces are `apps/tv`, `apps/server`, `packages/contracts`, `packages/tsconfig`, and `packages/tooling`.
Each owns its dependencies and TypeScript configuration.
Shared dependency versions live in the root catalog; internal dependencies use `workspace:*`.

### TypeScript editor diagnostics

After the frozen install, open the repository in Neovim 0.11 or later with Bun on `PATH`.
Run this command from the repository root:

```sh
nvim --clean --cmd 'luafile .nvim/effect.lua'
```

This starts only the workspace-pinned Effect TSGo for TypeScript and TSX.
For another editor that accepts a custom stdio server, set its working directory to the repository root.
Use `bun --no-env-file run --silent typecheck:project --lsp --stdio` and disable its other TypeScript servers.

The editor is optional. The same compiler runs in `bun run typecheck`, with no language server connection.
To check one project, run `bun --no-env-file run typecheck:project -p apps/server/tsconfig.json` or substitute another project config.
If Hono RPC declarations are missing or stale, run `bun run server:types` or the full typecheck.

## Nix packages

The flake supports `x86_64-linux`.
Its nixpkgs input follows `nixos-unstable`, with an exact revision recorded in `flake.lock`.
Both builds include Bun 1.4.4 and locked dependencies; neither needs host Bun, a TMDB token, or TV access.
Only declared source files enter the builds, not `.env`, existing `node_modules`, or `dist`.

```sh
nix build .#app-server --out-link result-server
nix build .#tv-ipk --out-link result-tv
```

The server executable is `result-server/bin/app-server`.
`bun build --compile` embeds the server and Bun in that executable; it needs no separate Bun installation or JavaScript bundle.
It disables runtime loading of `.env`, `bunfig.toml`, `tsconfig.json`, and `package.json`.
Nix still supplies its shared-library runtime dependencies.
The TV artifact is `result-tv/com.homescreen.launcher_0.2.0_all.ipk`.
The TV build stages fresh assets and uses the official webOS CLI without a second minification pass.
The TV runs browser JavaScript, so Bun executable compilation does not apply to the IPK.
Pinned inputs make builds self-contained; IPK byte-for-byte reproducibility is not established.

The TV package defaults to `https://homescreen.veracoechea.com` for its API.
Override the address at build time:

```sh
nix build --impure --out-link result-tv --expr '
  (builtins.getFlake (toString ./.)).packages.x86_64-linux.tv-ipk.override {
    apiUrl = "https://homescreen-test.veracoechea.com";
  }
'
```

The address must be an HTTP(S) origin without credentials, a path, or a query.
Changing it requires rebuilding the IPK.
The package contains UI assets, not server credentials or a bundled media catalog.

For homelab integration, consume `inputs.homescreen.packages.x86_64-linux.app-server` from this repository's flake.
Run `${package}/bin/app-server` with the runtime environment described below.
This repository provides no service module, service management, proxy, or deployment automation.
Dotfiles owns those settings and remains unchanged.

The builds share a fixed-output dependency derivation with a frozen install and no lifecycle scripts.
When dependencies change, refresh its hash in `nix/packages.nix`.
`bun2nix` 2.1.2 does not support this project's Bun lockfile version 2, so it is not an input.
When upgrading Bun, update the root runtime pin and nixpkgs lock together.
The build rejects a nixpkgs Bun version that differs from `package.json`.

## TV build mode

Vite serves the TV app over HTTP during development. The Bun API remains behind the same-origin media proxy.
The packaged TV still loads one classic `main.js` beside `index.html`; see [ADR-0009](docs/adr/0009-use-react-and-eager-tanstack-router-on-the-tv.md).

`apps/tv/src/env.ts` exposes the typed `Env.mode` value, either `development` or `production`.
It also exposes the public, build-time `Env.apiUrl`.
These are application settings, separate from the renderer's production build.

- `bun run dev` and `bun run build` select development mode.
- `bun run build --production` and `nix build .#tv-ipk` select production mode.
- Development uses native webOS integration when available and simulated TV operations otherwise.
- Production never simulates TV operations, including explicit demo requests.
- Both modes use live media; test fixtures and hardcoded feature previews remain separate.

Outside Nix, set `TV_API_URL` to override the API address for `bun run build`.
Development otherwise uses the document origin; production defaults to the homelab HTTPS origin.
Set `TV_OUT_DIR` to choose a build output directory.
Only public settings enter the browser bundle; arbitrary environment-variable injection stays disabled.

## Developer TV package

The fixed-file build includes `appinfo.json` and an 80x80 launcher icon.
It uses `com.homescreen.launcher` as its developer app ID.
The launcher needs neither the media server nor a running computer after installation.
Media panels can show errors while app tiles remain usable.

Build the IPK with Nix:

```sh
nix build .#tv-ipk --out-link result-tv
```

After the owner approves device access, install the resulting IPK through Dev Manager.
Keep Developer Mode credentials and passphrases in Dev Manager, never in this repository or issue comments.
Open Homescreen from the TV launcher.
The app selects native integration when `PalmSystem` and `PalmServiceBridge` are available.
Development browsers show an explicit simulation; `mode="runtime"` rejects unsupported browsers instead.
Production reports unavailable integration when the native bridge is absent.
In development, explicit `mode="demo"` never sends TV requests, even on a supported TV.

The adapter checks known IDs with Application Manager `getAppLoadStatus({ appId })`.
It requests normal app launch with `launch({ id })`, without content parameters.
Requests time out after five seconds and cancel on exit.
Checks refresh on foreground return or the tile's retry action, without polling.
Only a successful negative check shows "Not installed".
Unknown installation status permits a launch attempt.
Native failures never substitute simulated results.

The [LG service contract](https://webostv.developer.lge.com/develop/references/application-manager)
defines these methods, but does not prove permission on a retail C3.
The bridge transport follows [LG's service implementation](https://webos-devrel.github.io/webOS.js/service.js.html).
`youtube.leanback.v4` is a source-backed candidate, not a C3-verified ID.
Package installation, C3 permissions, actual launch, remote navigation, foreground return, persistence, and computer-off operation remain physically unverified.
Home-button interception and cross-app Back behavior are not implemented or promised.

## Media server

`apps/server/src/main.ts` owns the chained Hono routes and is the only server runtime entry point.
It serves media discovery, title details, and current weather.
The browser uses inferred Hono RPC types without a second schema or validation layer.
TMDB credentials, endpoint selection, aggregation, and normalization stay on the server.

| Request                 | Purpose                                                               |
| ----------------------- | --------------------------------------------------------------------- |
| `GET /media/catalog`    | Trending or popular movie cards                                       |
| `GET /media/discovery`  | Categorized media and official trailers                               |
| `GET /media/movies/:id` | Film metadata, cast, trailers, and regional watch listings            |
| `GET /media/tv/:id`     | Series metadata, cast, seasons, trailers, and regional watch listings |
| `GET /media/weather`    | Current conditions in Fahrenheit, when configured                     |

The development UI proxies these reads so browser requests stay same-origin.
Film watch listings support US, GB, and CA.
Media failures show a retry panel. Home keeps the Welcome and Your Apps available.
There is no offline media mode or bundled catalog.
Home picks a bundled wallpaper from the active theme at launch.
The server caches weather for ten minutes and does not cache TMDB results.
Better Fetch uses native fetch with a timeout and generated Zod validation.
The packaged server accepts runtime environment variables only and does not load `.env` files:

| Variable                | Default     | Purpose                                   |
| ----------------------- | ----------- | ----------------------------------------- |
| `TMDB_API_ACCESS_TOKEN` | Required    | Server-only TMDB access token             |
| `MEDIA_HOST`            | `127.0.0.1` | HTTP bind address                         |
| `MEDIA_PORT`            | `3002`      | HTTP port, between 1 and 65535            |
| `ZIP_CODE`              | Unset       | Server-only five-digit US ZIP for weather |

Only the server sends the ZIP to Open-Meteo for geocoding. The TV receives the temperature and conditions.
When `ZIP_CODE` is unset, Home omits weather.

The homelab terminates HTTPS at `homescreen.veracoechea.com` and proxies API requests to this HTTP listener.
It also owns LAN DNS, certificate renewal, and firewall restrictions.
The TV must trust the HTTPS certificate; do not disable certificate verification.
An ordinary hostname does not restrict access to the LAN.

The API has no authentication and permits credential-free cross-origin reads with `Access-Control-Allow-Origin: *`.
This supports packaged webOS file origins and also permits other browser origins to read the API.
CORS is not an access restriction.
Deploy only behind the homelab's trusted-LAN network policy, never publicly.
The UI still needs outbound access to TMDB artwork, and the server needs the TMDB API.
Physical-C3 HTTPS and CORS behavior require device verification.

### Catalog during the Effect migration

Keep `GET /media/catalog` during the migration. The shared `MediaRpcs` contract also exposes
`Catalog` at `POST /media/rpc`. The payload accepts `category: "trending"` or
`category: "popular"`. An empty payload selects weekly trending movies, as the GET route does.

The TV defines a legacy Catalog query, but no screen or route calls it.
The dev proxy forwards Catalog requests, and server tests exercise the GET route.
The browser fixture server does not use it. This repository packages the API without
Catalog-specific deployment rules. The owner's
[homelab configuration](https://github.com/fveracoechea/dotfiles/blob/c93bf26d199cf853f6eeaf84271809b538fe5c22/hosts/homelab/services/homescreen.nix)
forwards LAN traffic to the server without filtering by path.

The documented GET route and proxy configuration show where a client can call it, not who does.
The issue discussion and GitHub searches did not identify an external caller.
Deployed configuration, access logs, and private clients were not verified.
Before retiring GET, confirm that external callers can move or get owner approval.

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

Run `bun run weather-api:generate` to regenerate the Open-Meteo Zod schemas and Better Fetch registrations.
The forecast and geocoding OpenAPI documents are pinned in `packages/tooling/src/weather-api/pinned/`.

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
Tests cover application rules and user behavior, including production launcher policy and API CORS.
They do not test frameworks, generated schemas, or tooling internals.
Installation and type checking emit the server's type-only RPC declarations.

Browser checks need Chromium, D-Bus session tools, and `ps`.
The Nix development shell supplies the system tools, pinned Bun, and the official webOS CLI.
Use `BUN_CHROME_PATH` to select Chromium.
Tests use disposable profiles with browser security enabled.
Evidence stays outside Git under the printed `/tmp/opencode/homescreen-browser-*` directory.
Desktop browser results do not establish physical-TV compatibility.

## Contributing

Read [CODING_STANDARDS.md](CODING_STANDARDS.md) and [AGENTS.md](AGENTS.md).
Architectural decisions live under [docs/adr/](docs/adr/).
