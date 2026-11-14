# Targeted mutation checks

Use mutation checks when delivering changed Bun-executed TypeScript logic or TSX tests.
The command runs Stryker 10.1.1 under Bun 1.4.4 on Linux.
It does not need Node, a browser, or a TV.

```sh
bun install --frozen-lockfile
bun run mutate src/modules/launcher/main.ts
bun run mutate src/components/button.focus.test.tsx
bun run mutate --since origin/main
bun run mutate --since HEAD tools/mutation/selection.ts
```

The first two paths illustrate future product files, not existing application implementations.
Run commands at the checkout root.
Targets must be literal checkout-relative paths under `src`, `tools`, `companion`, or `native`.
Use no leading `./`, absolute paths, parent segments, shell patterns, or range suffixes.
Symlinks, ambiguous owners, missing files, and unsupported extensions fail.
An invocation without targets or `--since <explicit-ref>` fails instead of selecting the repository.
There is no incremental cache or global mutation-score threshold.

## Unit and test ownership

Production targets support `.ts` and `.tsx`.
For `button.tsx`, direct tests include `button.test.tsx`, `button.focus.test.tsx`, and `button.test.ts` in the same directory.
Bun's `.spec` and `_test`/`_spec` suffixes also work.
Explicit `.scenario.ts[x]` and `.scenarios.ts[x]` files are beside-tests too.
They run through exact paths without entering default Bun discovery.
Scenario names precede the test suffix, as in `button.keyboard.test.tsx`, not `button.test.keyboard.tsx`.
The longest existing unit basename owns a scenario.
For example, `button.focus.test.tsx` belongs to `button.focus.tsx` when that unit exists, otherwise to `button.tsx`.
Having both `.ts` and `.tsx` candidates with the same basename is ambiguous and fails.
Selecting either a unit or its beside-test runs all that unit's direct scenarios.
Each unit runs separately, so another unit's tests cannot hide missing direct assertions.

Tests, declarations, fixtures, generated/vendor directories, generated file suffixes, and C are not mutation targets.
Missing direct tests fail before any mutation run starts.
Public module tests do not replace direct beside-tests for a selected private unit.

## Explicit refs and changed lines

`--since` resolves the supplied ref to a commit, then compares that commit with the current worktree.
This includes committed changes after the ref, staged changes, and unstaged changes.
Eligible untracked production units run in full.
Tracked units use zero-context added/modified line ranges in their current contents.
Optional targets narrow that selection; they do not request a full-unit fallback.
An explicitly selected unit with no surviving changed production lines fails.

Rename detection is disabled deliberately.
A rename is a deletion plus a new destination, so the entire destination is eligible.
Deleted files and deletion-only hunks have no surviving production lines to mutate.
They cannot produce a successful empty run.
Changes to comments or types can also produce zero mutants, which fails as incomplete.

Test-only changes require an explicit owning-unit run **without `--since`**.
A changed test with no changed production lines refuses automatic diff selection.
For example, use `bun run mutate src/components/button.tsx` after changing only its tests.
An empty source diff is never reported as mutation-verified.

## Execution and outcomes

The CLI copies tracked and non-ignored untracked files into a fresh temporary directory for each unit.
It skips deleted files, build output, `.env*`, and Git metadata.
Snapshot limits are 5,000 paths, 20 MiB per file, and 100 MiB total.
Snapshot symlinks fail, except for the command's own link to installed `node_modules`.
Stryker creates its instrumented sandbox inside that copy; original source files are never instrumented.
Environment inheritance is limited to `PATH`, temporary home paths, and the command's own settings.
Automatic dependency installation is disabled.

Stryker's command runner starts a new Bun process for every initial run and mutant.
It selects exact test paths with `--isolate --bail` and disables coverage-based selection.
Each selected test process has a two-second wall-clock limit and a 512 KiB output limit.
Each unit has a two-minute execution deadline.
These bounds are intentionally conservative; a slow valid suite fails instead of gaining extra time silently.
Temporary directories and the Linux process groups are cleaned after success, failure, timeout, and handled execution interrupts.
Each test process owns a process group that stops before the next mutant runs.
The CLI records the active test group for cleanup if its runner crashes.
An external `SIGKILL` of the CLI itself cannot guarantee cleanup.

These are file and process isolation mechanisms, not a security sandbox for hostile tests.
Tests still run with the developer's privileges and share installed dependencies.
Code that creates independent sessions or detached process groups can escape group cleanup.
There is no hard memory quota or permission change.
Run only trusted tests; mutation checks grant no device access or action permissions.

| Exit | Meaning                                                                                                                            |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `0`  | The initial run passed, at least one mutant ran, and all executed mutants were killed by assertions.                               |
| `2`  | Invalid selection, ref, suppression, unsupported host, or snapshot setup.                                                          |
| `3`  | A selected unit has no direct beside-tests.                                                                                        |
| `4`  | A complete run has survivors.                                                                                                      |
| `5`  | Incomplete execution, including timeout, crash, runtime error, instrumentation failure, missing results, or zero executed mutants. |
| `6`  | The initial run failed, timed out, crashed, or had empty/skipped test execution.                                                   |

Missing tests take precedence before execution.
For multiple units, the highest execution exit code wins.
Survivor and incomplete diagnostics include the unit, mutant ID, source location, mutator, and replacement.
Redirect stdout and stderr to retain the evidence for a delivery.

The stock command runner treats every nonzero exit as a killed mutant.
Our Bun wrapper records each real process outcome in a separate journal.
Only a completed Bun assertion failure can become `Killed`.
Timeouts, signals, unhandled runtime errors, output overflow, and inconsistent results become `Incomplete`, never `Killed`.
Output classification is conservative and tied to the pinned Bun version.
Custom failures without Bun's assertion diagnostic fail as incomplete rather than inflating the result.
The CLI reconciles every Stryker result with that journal before reporting success.
Its normalized counts, not Stryker's internal command-runner status, are authoritative.

## Suppressions and delivery evidence

Only one named mutator on the next line may be suppressed, with a reason of at least ten characters.
Explain why the mutant is equivalent or why the behavior is unspecified.

```ts
// Stryker disable next-line EqualityOperator: Equal inputs return the same value under either comparison.
return left < right ? right : left;
```

Whole-file, range, `all`, multi-mutator, restored, and unexplained directives fail selection.
Ignored mutants and their reasons remain visible in the command output.
Disclose each accepted suppression in the delivery; do not suppress survivors just to obtain success.
An entirely suppressed selection still fails because no mutant ran.
This implementation does not copy Operator source; dependency licenses remain with their installed packages.

`bun run test tools/mutation/selection.test.ts` tests the public selector without running mutation.
`bun run test:mutation` invokes the real package CLI on disposable TS/TSX projects.
The probes cover killed, survived, missing-test, initial-failure, timeout, crash, runtime-error, instrumentation-error, and empty-run outcomes.
They also cover ref ranges, scenario ownership, suppression policy, fresh PIDs, isolated globals, and descendant cleanup.
The CLI probes are explicit scenarios, outside the default unit suite, `quality`, and ordinary CI.
Run them when changing mutation tooling; they are not an every-push mutation gate.

For a delivery, record the explicit target/ref, exit code, normalized outcomes, and any incomplete cases or suppressions.
Do not claim a run with survivors or incomplete results as mutation-verified.
These checks cover code Bun actually executes, including native Preact TSX exercised by its tests.
They do not establish browser-bundle, native-C, or physical-TV mutation coverage.
