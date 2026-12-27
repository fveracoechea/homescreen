# Homescreen

Homescreen is an app launcher and watch guide for LG webOS TVs. Open your apps from Home, browse movies and TV shows, and see where a title is available before you switch apps.

The project targets the LG C3. You can try the interface in a desktop browser with your keyboard. The browser simulates TV actions, so it won't open apps or switch inputs on your TV.

## Screenshots

| Home                                                                                                                                   | Explore                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [![Home with a forest wallpaper, clock, weather, and app tiles](docs/screenshots/home.webp)](docs/screenshots/home.webp)               | [![Explore with search, genre filters, and a grid of movie posters](docs/screenshots/explore.webp)](docs/screenshots/explore.webp) |
| **Movie details**                                                                                                                      | **TV show details**                                                                                                                |
| [![Dune: Part Two with movie facts and trailers against full-width artwork](docs/screenshots/movie.webp)](docs/screenshots/movie.webp) | [![The Simpsons with show details, a trailer, and where to watch](docs/screenshots/tv-show.webp)](docs/screenshots/tv-show.webp)   |

The screenshots show the browser preview with fixture data. Movie and TV data and artwork come from [TMDB](https://www.themoviedb.org/). Home wallpaper credits are available in the app.

## Development

Install the Bun version in [.bun-version](.bun-version). For live movies and TV shows, add your [TMDB API read access token](https://developer.themoviedb.org/docs/authentication-application) to a `.env` file in the repository root:

```dotenv
TMDB_API_ACCESS_TOKEN=your_token_here
```

Set `ZIP_CODE` to a five-digit US ZIP code if you want weather on Home. The TV receives the forecast without the ZIP code.

```sh
bun install --frozen-lockfile
bun run dev
```

Open [localhost:3001](http://localhost:3001). The development command starts the TV interface and the media server together. Use the arrow keys to move and Enter to select.

Run `bun run build` to build the TV app, then open `apps/tv/dist/index.html` to preview the packaged layout. Run `bun run quality` for the full development checks.

## Developer TV package

On `x86_64-linux`, build the webOS package with Nix:

```sh
nix build .#tv-ipk --out-link result-tv
```

The installable `.ipk` is in `result-tv/`. It needs its own media server address for live catalog data. Set `apiUrl` on the Nix package before building for your deployment:

```sh
nix build --impure --out-link result-tv --expr '
  (builtins.getFlake (toString ./.)).packages.x86_64-linux.tv-ipk.override {
    apiUrl = "https://homescreen.example.com";
  }
'
```

For the webOS 11 Default Home setup, start with an already-rooted TV and Homebrew Channel 0.8.0 or later with root access enabled. Install and open [Home Chooser](https://github.com/webosbrew/home-chooser) once before installing Homescreen. Install the `.ipk` with Dev Manager or run `just tv-install` with your configured SSH destination.

In Home Chooser, record the current Default Home and confirm you can reopen the chooser without Homescreen before selecting **Homescreen**. To switch back, reopen the chooser and restore the previous selection. Browser checks do not verify the physical remote or Home button.

The LG C3 displays web apps at [1920 × 1080](https://webostv.developer.lge.com/develop/specifications/app-resolution) and scales them to its 4K panel. TV apps can still play native 4K video.

## Media server

Run the server on its own with `bun run app-server:start`, or build a standalone binary with `nix build .#app-server --out-link result-server`. The binary is at `result-server/bin/app-server`. Give it `TMDB_API_ACCESS_TOKEN` in its runtime environment and set `ZIP_CODE` if you want weather.

The server listens on `127.0.0.1:3002` by default. Use `MEDIA_HOST` and `MEDIA_PORT` to change the listener. Keep it on a trusted network. The API has no authentication and allows browser requests from any origin. If you use a reverse proxy, forward `/media/rpc` and `/wallpapers/` and use a certificate your TV trusts.

### NixOS deployment

Add Homescreen as a flake input and import the module:

```nix
{
  imports = [ inputs.homescreen.nixosModules.default ];
  services.homescreen.enable = true;
}
```

Put the media server variables in `/var/lib/homescreen/homescreen.env` by default. Make the file root-owned with mode `0600` and supply it at runtime. The module leaves the firewall closed. See [`nix/homescreen.nix`](nix/homescreen.nix) for listener settings and the optional Caddy IP allowlist.

For TV management, build `nix build .#cli` or enable `services.homescreen.cli.enable` on NixOS. Use `homescreen profile-schema` to inspect the TV Profile format and `homescreen plan` to preview changes. See the [TV management notes](LLMS.md#tv-management) for runtime setup and recovery.

## Contributing

Read [AGENTS.md](AGENTS.md) and [CODE_STYLE.md](CODE_STYLE.md) for project rules. [LLMS.md](LLMS.md) maps the workspaces and explains what to check when changing the TV app, media server, or CLI.
