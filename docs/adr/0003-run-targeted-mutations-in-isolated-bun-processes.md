# ADR-0003: Run targeted mutations in isolated Bun processes

## Status

Accepted. Recorded 2026-11-15 from the existing mutation documentation.

## Context

Coverage did not show whether assertions detected changed behavior.
Unrelated tests could hide missing direct assertions in repository-wide mutation runs.
Stryker's stock command runner counted any nonzero exit as a kill, including crashes and timeouts.

## Decision

Run explicitly selected TypeScript units with their direct beside-tests in fresh snapshots and bounded Bun processes.
Require explicit targets or comparison refs; reject missing tests, ambiguous ownership, and empty selections.
Reconcile Stryker results with actual process outcomes so only assertion failures count as kills.
Report survivors and incomplete execution separately, with narrow, explained suppressions.
Keep targeted mutation checks outside ordinary quality and every-push CI.

## Consequences

Test-only changes require an owning-unit run rather than an empty changed-line selection.
Conservative deadlines can reject valid slow suites; process isolation does not sandbox hostile tests.
Bun mutation results do not establish browser, native-C, or physical-TV coverage.

## Alternatives considered

Repository-wide scores could hide missing assertions for a changed unit.
Counting every nonzero exit as a kill would inflate results with infrastructure failures.

Related: ADR-0001 defines ordinary quality; ADR-0004 keeps browser evidence separate.
