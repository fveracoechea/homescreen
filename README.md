# homescreen

A fast personal dashboard for an LG webOS TV, initially targeting an LG C3.

Planned features:

- Favorite app shortcuts.
- Movie and TV recommendations from TMDB.
- Home Assistant actions and device status.
- Directional remote navigation and Magic Remote pointer support.

The proposed stack is React, TypeScript, Vite, and TanStack Query, organized into deep modules and developed with TDD.
See [issue #1](https://github.com/fveracoechea/homescreen/issues/1) for architecture, folder structure, performance goals, and platform constraints.

## Status

The main branch is planning-only; no production application exists yet.
The `prototype/react-preact-benchmark` branch contains throwaway React and native Preact dashboards with a Bun.WebView resource comparison.
On that branch, see [`prototypes/framework-comparison/README.md`](prototypes/framework-comparison/README.md) and [`docs/research/react-preact.md`](docs/research/react-preact.md).
A normal webOS app does not replace LG Home or take over the Home button.

## Contributing

Read [AGENTS.md](AGENTS.md) for the issue-tracker and domain-documentation conventions.
