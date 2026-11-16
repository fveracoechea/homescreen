## Guidelines
- Comments: Minimal inline comments, prefer self-documenting code
- Commit most changes and push them to main.
- Do not write unsolicited markdown unless explicitly asked or required by a skill.

## Intent skills

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.

Before editing files for a substantial task:
- Run `bunx --no-install --package @tanstack/intent intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `bunx --no-install --package @tanstack/intent intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

## Preact

Before changing components, state, browser subscriptions, hooks, or routing, read `docs/agents/preact.md`.

## Issue tracker

Issues and specs live in this repo's GitHub Issues.
Before reading or updating tracked work, read `docs/agents/issue-tracker.md`.

## Triage labels

Use the five default triage labels.
Before classifying an issue, read `docs/agents/triage-labels.md`.

## Domain docs

Use a single-context layout with root `GLOSSARY.md` and `docs/adr/`.
Before exploring domain concepts or changing architecture, read `docs/agents/domain.md`.
