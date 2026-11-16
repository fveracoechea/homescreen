# homescreen

A fast personal dashboard for an LG webOS TV, initially targeting an LG C3.

Planned features:

- Favorite app shortcuts.
- Movie and TV recommendations from TMDB.
- Home Assistant actions and device status.
- Directional remote navigation and Magic Remote pointer support.

The selected stack is native Preact, TypeScript, preact-iso, and Preact Query, organized into deep modules and developed with TDD.
Bun owns development tooling; the TV does not run Bun.
See [issue #1](https://github.com/fveracoechea/homescreen/issues/1) for architecture, folder structure, performance goals, and platform constraints.

## Status

The quality foundation and targeted TS/TSX mutation tooling are runnable; product implementation has not started.
Automatic startup and physical Home-button interception require a separate on-TV helper.
Device compatibility and physical behavior are unverified.

## Development

Install Bun 1.4.4, then run:

```sh
bun install --frozen-lockfile
bun run quality
```

See [quality commands and limits](docs/quality.md) and the [lint adoption table](docs/lint-adoption.md).
Use [targeted mutation checks](docs/mutation.md) when delivering changed Bun-executed tests.

## Contributing

Read [coding standards](CODING_STANDARDS.md) for project patterns and tool documentation.
Read [AGENTS.md](AGENTS.md) for the issue-tracker and domain-documentation conventions.
