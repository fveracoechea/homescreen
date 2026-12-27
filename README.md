# homescreen

A personal dashboard for an LG webOS TV, initially targeting an LG C3.
React, TypeScript, TanStack Router, and TanStack Query power the UI.
Bun runs development tools and the Effect media server, not the TV.

## Target TV

The owner reported this LG C3 configuration on 2026-12-26:

| Model       | Firmware | webOS  |
| ----------- | -------- | ------ |
| OLED77C3PUA | 43.22.04 | 11.2.0 |

The C3 has a **3840 × 2160 (4K) panel**, but [LG limits web app graphics to **1920 × 1080 (1080p)**](https://webostv.developer.lge.com/develop/specifications/app-resolution).
The [Homescreen manifest](apps/tv/webos/appinfo.json) requests 1080p. The TV scales the rendered UI, including wallpapers, to fill the 4K panel.
Video playback supports native 4K.

Target 1080p for full-screen wallpapers on this TV.
To check the graphics resolution, read `window.innerWidth` and `window.innerHeight` in the packaged app.
The webOS `deviceInfo` fields `screenWidth` and `screenHeight` report video playback resolution.

## Development

Install Bun 1.5.0. Run commands from the repository root:

```sh
bun install --frozen-lockfile
bun run dev
bun run build
```

Use `bun run verify` for static checks or `bun run quality` for the full CI suite.

For live media, put `TMDB_API_ACCESS_TOKEN` in the ignored root `.env` file.
`bun dev` starts the UI at `http://127.0.0.1:3001/` and the media API on loopback port 3004.
Use `PORT` and `MEDIA_PORT` to change those ports.
`MEDIA_HOST` changes the API bind address.
Reload the browser to rebuild UI changes. The server watches its source.
`bun run app-server:start` starts only the media server, on loopback port 3002 by default.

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

## Nix packages

The flake supports `x86_64-linux`.
Its nixpkgs input follows `nixos-unstable`, with an exact revision recorded in `flake.lock`.
Both builds include Bun 1.5.0 and locked dependencies; neither needs host Bun, a TMDB token, or TV access.
Only declared source files enter the builds, not `.env`, existing `node_modules`, or `dist`.

```sh
nix build .#app-server --out-link result-server
nix build .#tv-ipk --out-link result-tv
```

The server executable is `result-server/bin/app-server`.
`bun build --compile` embeds the server and Bun in that executable; it needs no separate Bun installation or JavaScript bundle.
It disables runtime loading of `.env`, `bunfig.toml`, `tsconfig.json`, and `package.json`.
Nix still supplies its shared-library runtime dependencies.
The TV artifact is `result-tv/com.homescreen.launcher_<version>_all.ipk`.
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

For standalone deployment, consume `inputs.homescreen.packages.x86_64-linux.app-server` from this repository's flake.
Run `${package}/bin/app-server` with the runtime environment described below, or use the NixOS module.

The builds share a fixed-output dependency derivation with a frozen install and no lifecycle scripts.
When dependencies change, refresh its hash in `nix/packages.nix`.
`bun2nix` 2.1.2 does not support this project's Bun lockfile version 2, so it is not an input.
When upgrading Bun, update the root runtime pin and nixpkgs lock together.
The build rejects a nixpkgs Bun version that differs from `package.json`.

### NixOS media service

With the Homescreen flake available as an input, import its module in your NixOS configuration:

```nix
{
  imports = [ inputs.homescreen.nixosModules.default ];
  services.homescreen.enable = true;
}
```

`nixosModules.homescreen` is an alias for the same module. The server is disabled by default.

| `services.homescreen` option | Default                     | Purpose                                                |
| ---------------------------- | --------------------------- | ------------------------------------------------------ |
| `dataRoot`                   | `/var/lib/homescreen`       | Dedicated root-owned directory, mode `0700`            |
| `server.environmentFile`     | `<dataRoot>/homescreen.env` | Required runtime systemd environment file              |
| `server.host`                | `127.0.0.1`                 | Media API bind address                                 |
| `server.port`                | `3002`                      | Media API TCP port                                     |
| `cli.enable`                 | `false`                     | Install the management CLI and provision private state |

Provision `server.environmentFile` at runtime, owned by root with mode `0600`.
Set `TMDB_API_ACCESS_TOKEN` there and optionally `ZIP_CODE`. Systemd reads the file before starting the
`homescreen.service` dynamic user, which cannot read the file or access `dataRoot`.
Keep secret values out of Nix expressions and store-backed files such as `environment.etc.*.text`.
Set the listener through `server.host` and `server.port`; these options take precedence over equivalent file entries.
The module opens no firewall ports.

For an existing Caddy deployment, opt into a virtual host with an explicit allowlist:

```nix
{
  services.caddy.enable = true;
  services.homescreen.caddy = {
    enable = true;
    domain = "homescreen.veracoechea.com";
    allowedNetworks = [ "10.0.0.0/24" ];
    certificateFile = "/var/lib/acme/veracoechea.com/fullchain.pem";
    keyFile = "/var/lib/acme/veracoechea.com/key.pem";
  };
}
```

The proxy connects to the configured media listener. An empty `allowedNetworks` denies every request;
Caddy checks the connecting IP, regardless of forwarded headers. Use Caddy's declarative virtual hosts.
Set both certificate references if using an existing ACME deployment and grant the Caddy user runtime
access to them. If omitted, Caddy handles certificates according to its configuration.
The consumer manages Caddy, DNS, certificate provisioning and renewal, and firewall rules.

### NixOS TV management

Enable the management CLI to stage a TV Profile on the NixOS host.

```nix
services.homescreen = {
  enable = true;
  cli.enable = true;
  tv = {
    host = "lg-c3";
    profile = {
      version = 1;
      privacy.promotions = false;
    };
  };
};
```

`tv.host` is an OpenSSH alias or hostname, separate from the profile.
The module stages the desired profile at `/etc/homescreen/tv-profile.json`.
The current Nix contract supports `privacy.promotions`, `privacy.adCookie`, and `privacy.livePlus`.
Each accepts a boolean or `{ value = false; required = true; }`.
Omitted settings are unmanaged.
Set `services.homescreen.tv.profile.enforcement.afterBoot` to `manual` or `deferred`.
Both use explicit apply today; requesting `deferred` makes the CLI report why it remains manual.
Extend the typed options and profile parity checks when the CLI schemas for #124–#127 land.
Use `homescreen profile-schema` for the authoritative JSON contract.

Activation stages files and provisions directories without connecting to the TV.
With the CLI enabled, `dataRoot` is root-owned and grants the `homescreen-manager` group traversal only.
The `operator`, `recovery`, `backups`, and `snapshots` directories beneath it are private to `homescreen-manager`.
For a custom `dataRoot`, make its ancestors traversable to that identity.
Keep the media environment file root-owned with mode `0600`, outside manager-owned directories.

Use existing administrator authorization to run commands as `homescreen-manager`.
Provision its OpenSSH configuration, credentials and independently verified `known_hosts` at runtime in `<dataRoot>/operator/.ssh`.
Use mode `0700` for `.ssh` and mode `0600` for the private key.
Keep keys and other secrets out of Nix expressions and the TV Profile.

```sh
manage() { sudo -u homescreen-manager -H -- /run/current-system/sw/bin/homescreen "$@"; }
manage doctor
manage plan
# Run only in an owner-approved rehearsal, after reviewing the Plan.
manage apply --authorize-native-writes "$APPROVED_TV_FINGERPRINT"
manage status
```

The CLI refuses native writes by default. For an owner-approved rehearsal, set
`APPROVED_TV_FINGERPRINT` to the independently verified OpenSSH `SHA256:...` host fingerprint.
Authorization covers supported reversible settings; it does not enable writers for promotional
app lists, preloading, or firmware host mappings.
See the [reboot persistence procedure](docs/research/lg-c3-performance-procedure.md#verify-reboot-persistence)
for recording a pre-reboot baseline, checking Drift, and reapplying explicitly.
Use `manage plan --profile /absolute/path/profile.json` to preview a private standalone profile readable by the manager.
Outside NixOS, build `nix build .#cli` or run the same package directly:

```sh
nix run .#cli -- plan --host lg-c3 --profile ./profile.json
```

Export a private recovery backup and keep a protected copy off the host.
To rehearse recovery, install the backup at the same path with `homescreen-manager` ownership and mode `0600`.

```sh
manage recovery export --output /var/lib/homescreen/backups/original.json
manage restore --dry-run --from /var/lib/homescreen/backups/original.json
```

For an owner-approved restoration, review the dry run, then run
`manage restore --from /var/lib/homescreen/backups/original.json --authorize-native-writes "$APPROVED_TV_FINGERPRINT"`.
Restore the previous Default Home separately in Home Chooser.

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

On webOS 11, use an already-rooted TV with Homebrew Channel 0.8.0 or later and root access enabled for it.
Install [Home Chooser](https://github.com/webosbrew/home-chooser) and open it once to complete setup **before** installing the Homescreen IPK.
If installation fails with `Not allowed permission is used`, finish setup in Home Chooser and reinstall Homescreen.
Install the single IPK with `just tv-install` using your configured root SSH destination, or through Dev Manager.

Open Home Chooser from the TV's app launcher and note the currently selected Default Home.
Before switching, rehearse opening Home Chooser without relying on Homescreen: try an LG Quick Access remote shortcut for Home Chooser from another app if the TV offers it.
An independent fallback is `ares-launch --device <configured-device> org.webosbrew.homechooser` from an authorized computer.
In Home Chooser, choose **Homescreen** and confirm. To restore the previous Default Home, open Home Chooser and select the choice you recorded (usually **LG Home**); then press Home to verify it.
From Homescreen's **Settings → TV → Default Home**, **Open Home Chooser** opens the same chooser, and the panel reports its API level, root service, permission and current selection.

The app selects native integration when `PalmSystem` and `WebOSServiceBridge` (or `PalmServiceBridge`) are available.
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
The permission-bearing package, Home and Back behavior, native remote controls, the independent recovery route and computer-off operation need physical acceptance on the LG C3.

## Media server

`apps/server/src/main.ts` composes and launches the Effect server.
It serves media discovery, title details, and current weather.
The TV and server share the `MediaRpcs` contract. All operations use JSON at `POST /media/rpc`.
TMDB credentials, endpoint selection, aggregation, and normalization stay on the server.

| Procedure       | Purpose                                                               |
| --------------- | --------------------------------------------------------------------- |
| `Catalog`       | Weekly trending or popular movie cards                                |
| `TrendingToday` | Today's trending film and series cards                                |
| `Discovery`     | Categorized media and official trailers                               |
| `Film`          | Film metadata, cast, trailers, and regional watch listings            |
| `Show`          | Series metadata, cast, seasons, trailers, and regional watch listings |
| `Weather`       | Current conditions in Fahrenheit, when configured                     |

The development UI proxies these reads so browser requests stay same-origin.
Film watch listings support US, GB, and CA.
Media failures show a retry panel. Home keeps the Welcome and Your Apps available.
There is no offline media mode or bundled catalog.
Home picks a wallpaper from the active theme at launch and immediately shows its bundled blur.
It fades to the full photo after the image decodes, independently of Weather and Discovery.
Rotation still checks every eight seconds. If the next photo is unavailable or has not decoded,
Home skips it and keeps the preview or last good photo.
The server caches weather for ten minutes and does not cache TMDB results.
Effect's HTTP client bounds upstream reads and validates responses with generated schemas.
The Bun listener uses a 10-second idle timeout.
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

`Catalog` accepts `category: "trending"` or `category: "popular"`. An empty payload selects weekly trending movies.
No TV screen calls it. It remains available to first-party clients through the shared RPC contract.
The legacy GET endpoints are no longer served. Before deployment, confirm that any private callers can switch to RPC.

### Home wallpapers

The packaged app server embeds five 1920 × 1080 Nord WebPs and serves the known files via
`GET /wallpapers/<content-hash>.webp` with `Content-Type: image/webp` and a one-year immutable cache.
The development UI uses its same-origin proxy; the packaged `file:` entry uses the configured
HTTPS origin. Forward `/wallpapers/` to the app server along with `/media/rpc` when deploying.
These images are separate from Effect RPC and the external TMDB artwork.
The TV package contains only the five inline blur previews and their full-photo references.

To regenerate the assets, use the original Pexels JPEGs identified in
[`theme.ts`](apps/tv/src/design-tokens/theme.ts) (the app shows the photo credits). Save the
originals outside the repository as `28350221.jpeg`, `417222.jpeg`, `36638154.jpeg`,
`30626339.jpeg`, and `30814735.jpeg`.
Use the locked development shell for Bun and ImageMagick:

```sh
nix develop --no-update-lock-file --command bun run wallpapers:prepare /path/to/originals
```

Preparation crops around the existing `center 44%` anchor, then uses `Bun.Image` to downscale
without stretching or enlarging, encode WebP at quality 90, and derive the matching placeholder.
Commit the generated WebPs in `apps/server/src/modules/wallpapers/photos/` and both generated
reference files together. Remove superseded WebPs after regeneration; keep originals out of both packages.

## TMDB schemas

```sh
bun run media-api:generate
```

Orval generates Effect response schemas for consumed operations from the pinned v3 OpenAPI document.
The output lives in `apps/server/src/modules/tmdb/`.
`operation-model.ts` corrects known upstream schema inaccuracies, including nullable artwork and fractional ratings.
Response defaults never invent missing upstream values.
Generated schemas do not expose additional app-server routes.

Run `bun run weather-api:generate` to regenerate the server-only Open-Meteo Effect response schemas.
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
The build caps the classic `main.js` script at 256 KiB using Bun gzip level 9.

Browser checks need Chromium, D-Bus session tools, and `ps`.
The Nix development shell supplies the system tools, pinned Bun, and the official webOS CLI.
Use `BUN_CHROME_PATH` to select Chromium.
Tests use disposable profiles with browser security enabled.
Evidence stays outside Git under the printed `/tmp/opencode/homescreen-browser-*` directory.
Desktop browser results do not establish physical-TV compatibility.

## Contributing

Read [CODE_STYLE.md](CODE_STYLE.md) and [AGENTS.md](AGENTS.md).
Architectural decisions live under [docs/adr/](docs/adr/).
