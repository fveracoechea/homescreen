# Homescreen project guide for coding agents

Start with [AGENTS.md](AGENTS.md) for repository instructions and [CODE_STYLE.md](CODE_STYLE.md) for verification. Use [GLOSSARY.md](GLOSSARY.md) for product terms. The [README](README.md) covers browser setup, TV installation, and server deployment.

## Find the owning workspace

| Change                                                     | Start here                                                                                                      |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| TV screens, launcher, and remote focus                     | [`apps/tv/src/routes/`](apps/tv/src/routes/) and [`apps/tv/src/modules/`](apps/tv/src/modules/)                 |
| Native or simulated TV actions                             | [`apps/tv/src/modules/tv-host/`](apps/tv/src/modules/tv-host/)                                                  |
| Media, weather, and wallpaper responses                    | [`apps/server/src/main.ts`](apps/server/src/main.ts) and [`apps/server/src/modules/`](apps/server/src/modules/) |
| Requests, responses, or errors shared by the TV and server | [`packages/contracts/src/media/`](packages/contracts/src/media/)                                                |
| TV Profile planning, application, and recovery             | [`apps/cli/src/command.ts`](apps/cli/src/command.ts) and [`apps/cli/src/modules/`](apps/cli/src/modules/)       |
| Build, schema generation, and browser fixtures             | [`packages/tooling/src/`](packages/tooling/src/)                                                                |
| Nix packages and deployed services                         | [`flake.nix`](flake.nix) and [`nix/`](nix/)                                                                     |

The root [package manifest](package.json) holds the shared dependency catalog and runnable scripts. Each workspace owns its manifest and TypeScript configuration. [`packages/tsconfig/`](packages/tsconfig/) holds the shared TypeScript settings.

## TV app

Read [ADR-0009](docs/adr/0009-use-react-and-eager-tanstack-router-on-the-tv.md) for routes, loading, and the TV bundle. Vite serves the React app over HTTP during development. The TV loads `index.html` and one classic `main.js` from disk. Keep routes eager and logical URLs in the entry document's `route` query parameter. The Chrome 94 entry script has a 256 KiB gzip limit.

`bun run dev` uses UI port 3001 and media port 3004 by default. `PORT` and `MEDIA_PORT` override them. The development UI proxies media and wallpaper requests to the same origin. For a standalone build, set `TV_API_URL` to an HTTP or HTTPS origin without credentials or a path. Use `bun run build --production` for production behavior or `TV_OUT_DIR` to change the output directory.

Development simulates TV actions when the native bridge is absent. Production reports the integration as unavailable. Keep Launcher usable when media or weather fails. Use `bun run dev:preview` for isolated feature previews backed by fixtures.

Before changing loading, retry, or remote focus, read the existing browser scenarios, such as [Explore](packages/tooling/src/testing/fixtures/explore.ts) and [Home loading](packages/tooling/src/testing/fixtures/loading.ts). Use the browser verification instructions below to run them.

For remote navigation and packaged routing, run `bun run test:browser`. Chromium, D-Bus session tools, and `ps` are available in the Nix development shell. `BUN_CHROME_PATH` selects a different Chromium binary. Use the printed `/tmp/opencode/homescreen-browser-*` path for evidence. Check native permissions, physical Home and Back, app launch and return, and HTTPS on the TV itself.

## Media contracts and assets

Read [ADR-0010](docs/adr/0010-share-effect-rpc-media-contracts.md) before changing schemas or errors. TV media reads use Effect RPC over JSON at `POST /media/rpc`. Keep provider credentials, upstream validation, and normalization on the server. TV feature modules own Query caching and retry policy. The `Catalog` RPC has no TV screen caller.

Change the operation model or pinned OpenAPI input before regenerating provider schemas. Use `bun run media-api:generate` for TMDB and `bun run weather-api:generate` for Open-Meteo. Review the generated changes with the input change.

For wallpapers, find the source photos in [`theme.ts`](apps/tv/src/design-tokens/theme.ts) and keep originals outside Git. Run `nix develop --no-update-lock-file --command bun run wallpapers:prepare /path/to/originals`. Commit the generated WebPs and both generated reference files together. The TV bundle holds the blur previews. The server serves the full images at `/wallpapers/<content-hash>.webp`.

## Packaging

[`nix/packages.nix`](nix/packages.nix) builds the TV package and compiles the Bun server and CLI. A packaged binary reads environment variables at runtime without loading `.env`. Refresh the fixed-output dependency hash when the locked dependencies change. Update the nixpkgs lock and Bun pin together when changing Bun.

## TV management

Read the [performance and recovery procedure](docs/research/lg-c3-performance-procedure.md) before working with a physical TV. Use [`apps/cli/examples/`](apps/cli/examples/) and `homescreen profile-schema` for TV Profile inputs. Omitted settings remain unmanaged. NixOS stages the profile at `/etc/homescreen/tv-profile.json`; activation does not connect to the TV.

On NixOS, run the CLI as `homescreen-manager`. Provision its OpenSSH configuration, credentials, and independently verified `known_hosts` in `<dataRoot>/operator/.ssh` at runtime. Keep credentials out of profiles and Nix expressions.

Use `doctor` and `plan` before `apply`. Native writes require owner approval and the independently verified TV host fingerprint. Use `recovery export` to make a private backup and `restore --dry-run` to check it before restoration. Keep the recovery backup private. Restore the previous Default Home separately through Home Chooser.
