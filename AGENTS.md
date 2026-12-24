## Guidelines

- Read [CODE_STYLE.md](CODE_STYLE.md) before writing or reviewing code.
- Run `operator --help` to discover Operator commands. Use Operator workflows for code reviews.
- Run `bun run verify` before handing back changes. See `bun run quality` for the full suite.
- Use `react-best-practices` for client-side React and `deep-modules` for Effect services and module boundaries.
- Comments: Minimal inline comments, prefer self-documenting code
- Commit most changes and push them to main.
- Do not write unsolicited markdown unless explicitly asked or required by a skill.

## Effect

- Before writing Effect code, read `node_modules/effect/AGENTS.md` and its `ai-docs/` in the workspace that imports `effect`.
- For fast feedback, run `bun --no-env-file run typecheck:project -p <workspace-tsconfig>` and `bun --no-env-file run lint --format=agent <changed-files>`.
- Run `bun run test <test-file>` for behavior changes. Run `bun run quality` before delivery.
- See [TypeScript editor diagnostics](README.md#typescript-editor-diagnostics) for the optional Effect language server.

## Intent skills

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.

Before editing files for a substantial task:

- Run `bun --no-env-file run intent list` from the workspace root to see available local skills.
- An empty list with "no skill sources are permitted" is intentional and supported: continue without dependency guidance. A selection reported as "not discovered" is unavailable guidance, not successful discovery; report it without downloading a replacement.
- If a listed skill matches the task, run `bun --no-env-file run intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

## Issue tracker

Issues and specs live in this repo's GitHub Issues.
Before reading or updating tracked work, read `docs/agents/issue-tracker.md`.

## Triage labels

Use the five default triage labels.
Before classifying an issue, read `docs/agents/triage-labels.md`.

## Domain docs

Use a single-context layout with root `GLOSSARY.md` and `docs/adr/`.
Before exploring domain concepts or changing architecture, read `docs/agents/domain.md`.
