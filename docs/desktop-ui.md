# Desktop Preact preview

This slice adds the first runnable product UI, not the complete dashboard or a TV package.
Overview opens companion settings through a source-owned Button.
Settings reports "Not configured" and sends no remote requests.
It does not report Home Assistant or helper activity.
Overview also provides a desktop-local favorites editor through `Launcher.UI.Favorites`.
This is partial delivery of #10 under #1, not completion of either story or a change to their dependencies.

## Run it

Use Bun 1.4.4 and Linux x86_64 for the tested browser commands.

```sh
bun install --frozen-lockfile
bun run dev
bun run build
nix develop --no-update-lock-file --command bun run test:browser
nix develop --no-update-lock-file --command bun run quality
```

`dev` listens only on `127.0.0.1:3000`.
Use `PORT=33415 bun run dev` when another local service owns port 3000.
Reload the page to rebuild source changes.
This small preview intentionally has no HMR runtime or custom file watcher.
`build` writes `dist/index.html`, `main.js`, `styles.css`, and an input/output metafile.
Open the built HTML directly for the fixed-file flow.
For example, `index.html?route=%2Fsettings` addresses companion settings.
No packaging or deployment command exists in this slice.

The optional Nix shell pins its source revision and content hash in `flake.lock`.
It supplies Chromium 151.0.7922.108, NSS certificate tools, and OpenSSL, not Bun.
It sets `BUN_CHROME_PATH` to that Chromium executable so Bun does not prefer a host-installed Google Chrome.
It does not install a user profile or change system trust.
CI enters the shell for system tools and runs the same quality command.
Ubuntu CI explicitly selects its preinstalled sandbox-capable Google Chrome and records its version.
The Nix Chromium build aborts there because its SUID sandbox helper is not configured.
CI uses the installed browser rather than changing helper privileges or disabling sandboxing.
Local Chromium and hosted Chrome results carry separate executable/version evidence.
Without Nix, provide a runnable Chromium-family executable, `certutil`, OpenSSL, D-Bus session tools, and `ps` on PATH.
`BUN_CHROME_PATH` can select an explicit executable.
That non-Nix path must repeat the browser checks; the pinned Nix environment is the reproducible reference.
Missing tools, an empty fixture list, failed assertions, and timeouts fail the command.

## Build choice and compatibility

Bun 1.4.4 builds native Preact 11.2.0 TSX with the automatic Preact JSX runtime.
The app uses native `@tanstack/preact-query` 5.107.1 and `preact-iso` 2.12.2.
One QueryClient lives at bootstrap, outside component rendering.
React and React DOM remain excluded; rendering and Query use their native Preact APIs.
The sole authorized compat import is `useSyncExternalStore`, as recorded in `docs/agents/preact.md`.
The build checks source imports as well as resolved artifact inputs to reject other compat APIs.
The pinned public compat entry retains some package initialization even when only this hook is imported; this is not a zero-compat-byte claim.

Retain Bun for this bounded desktop slice; Vite is not needed here.
The maintained pipeline is Bun's browser IIFE build plus Tailwind's own CLI, invoked by Bun.
The entry is a local classic script with no separately fetched chunks.
The HTML template explicitly names local assets instead of relying on module-script HTML output.
The direct Bun HTML probe emitted a module script whose `file:` request Chromium rejected with `CorsDisabledScheme`.
The delivered classic script loads under the same unchanged browser security policy.
Bun's browser target does not downlevel JavaScript for a TV engine.
Neither the JavaScript target nor the C3 CSS target is selected here.

Tailwind 3.4.19 and `tailwind-variants` 0.3.1 use the Tailwind 3-compatible merger.
Tailwind 4 requires Chrome 111+, Safari 16.4+, and Firefox 128+ according to its upgrade guide.
Bundler transforms cannot repair that CSS floor.
The selected Tailwind 3 output is tested only on the recorded desktop Chromium, not certified for an unknown C3 engine.
See [Tailwind's browser requirements](https://tailwindcss.com/docs/upgrade-guide#browser-requirements).

The browser compatibility fixture mounts the native Query provider and a parsed synthetic local query.
It constructs a Better Fetch 1.3.3 schema client with Zod 4.6.7.
This establishes bundle/runtime composition, not authenticated HTTP or CSP acceptance.
The product itself has no HTTP client or synthetic status read yet.

## Fixed-file navigation

`src/lib/file-location.ts` supplies the public typed `LocationProvider.ctx`.
It only transports logical URLs through the entry file's `route` query parameter.
The real `preact-iso` Router and Route retain all route matching and rendering.
There is no custom matcher, hash-routing option, or router fork.
This public-context composition is not an upstream location-adapter support guarantee.

The adapter normalizes logical URLs and rejects external, malformed, fragment-bearing, or duplicate route values.
Startup canonicalizes with replaceState.
The provider reads browser location through the approved `useSyncExternalStore` hook instead of mirroring it in local state.
Its stable subscription releases history and click listeners when Preact completes subscription cleanup.
Already-current destinations do not push another entry.
Ordinary same-entry links and imperative navigation share the same URL policy.
Modified clicks, downloads, other targets, other files, and native fragments remain browser-owned.
Native physical fragments stay separate from logical route state.
Unrelated entry query parameters are discarded by this desktop policy.
Actual webOS launch metadata must be checked before production adoption.

Product screens stay eager and synchronous.
The test-only fixture characterizes real `onLoadStart` and `onRouteChange` callbacks with one released suspension.
Initial entry and search-only transitions do not call those callbacks.
Synchronous path changes call `onRouteChange`, not `onLoadStart`.
There are no remote reads to prefetch in this slice.
The dependent status slice must wire both callbacks to its public read operation and handle omitted initial/search-only transitions itself.
Do not add product lazy routes based on this fixture.
Earlier controlled probes found unsafe blank/obsolete content during competing suspended routes.

Desktop history uses ordinary browser history traversal and popstate.
The app does not translate physical Back key events or claim platform exit ownership.
C3 packaged URLs, launch metadata, physical Back, and app return remain untested.

## Button and module ownership

Import `Button` directly from `src/components/button`.
Its closed variants are `primary` and `secondary`.
It renders a native button, defaults to `type="button"`, and forwards native events, children, and a DOM ref.
Use `disabled` for unavailable interaction and `aria-busy` for pending interaction.
Busy buttons retain their name and become natively disabled.
`class` accepts a plain string; signal-valued class, disabled, and busy props are intentionally outside this small API.

`src/components/button.browser.tsx` is the small browser example page, not a component catalog.
The browser checks native Enter, Space, pointer activation, DOM focus, forwarded references/events, and disabled/busy behavior.
Import `IconButton` directly from `src/components/icon-button` for a labeled decorative icon control.
Pass a required `label` string and an `icon` element, for example `<IconButton label="Refresh status" icon={<RefreshIcon />} />`.
The label stays visible and supplies the accessible name; the icon wrapper is hidden from assistive technology.
Caller icons must be decorative and non-interactive; local SVGs use `focusable="false"`.
IconButton composes Button's variants, disabled/busy behavior, native events and direct DOM ref forwarding.
Configured synthetic settings uses it for the existing read-only refresh; unconfigured settings still exposes no action control.
The example page includes enabled, disabled and busy refresh controls.
This is only the existing-settings subset of #7; full-story prerequisites #5/#6 and complete #7 acceptance remain open.
No dialog exists without a consumer.
Spatial focus remains future Navigation ownership.
HomeControl owns its finished settings view behind `HomeControl.UI.Settings`.
Shared components remain independent of Query and feature/runtime implementations.

The visual baseline is deliberately functional, as #7 requires.
It uses system text, white (`#ffffff`), slate text (`#0f172a`), muted text (`#475569`), borders (`#cbd5e1`), and blue focus (`#1d4ed8`).
The layout is a wrapping header/nav, one left-aligned main region, and a preview limitation footer.
There are no remote fonts, animation, theme tokens, or visual-golden assertions.
This is not a final palette or dashboard layout.

## Test evidence and limits

### Desktop-local favorites

The Launcher module owns its inline form, ordered list, validation, storage and editing feedback.
Configure a display name and app ID, then use Add favorite, Remove, Move earlier and Move later.
Names are rendered as text, including any HTML-looking input.
App IDs are user configuration, not proof of installation or platform validity.
Every launch button is disabled; desktop launch is unavailable and installation is unchecked.
No launcher action dispatches a launch or sends a network request.

Launcher owns only the `homescreen.launcher.favorites` localStorage key.
Its strict Zod format is `{ version: 1, favorites: [{ name, appId }] }`.
Names and IDs are trimmed and limited to 80 and 256 UTF-16 code units respectively.
Both must be nonempty and contain no control characters; IDs also reject whitespace.
The list permits at most 32 unique, case-sensitive app IDs.
Serialized reads are limited to 65,536 UTF-16 code units before JSON parsing.
Oversized, malformed, duplicate, unknown-version or invalid stored data produces an explained empty state without rewriting storage.
Only a later explicit successful edit replaces the owned value.

Read and write failures are nonfatal.
Accepted edits remain in memory, including route departure and return, when saving fails.
The next explicit edit retries saving; no timer or replay queue runs.
Warnings clear only after a successful save.
Owned-key storage events reconcile external changes, including origin-wide deletion events, without reading unrelated keys.
Unsaved local edits take precedence over external events until an explicit edit saves successfully.
Same-window actions notify subscribers; unchanged snapshots remain stable and the last unsubscribe removes the browser listener.
Successful saves preserve the exact list order after reload in the same browser profile.

Standard Tab/Shift+Tab, Enter/Space and pointer controls remain visible and natively operable.
Moving an item restores its corresponding control, or the enabled opposite control at a list edge.
Removing an item focuses the next item's Remove control, then the previous item's, then the first form input.
These are local editing rules, not spatial navigation or full remote focus restoration.

Run the owned isolated tests and full bundled browser suite:

```sh
bun run test src/modules/launcher/main.test.tsx src/modules/launcher/policy.test.ts src/modules/launcher/store.test.ts src/modules/launcher/ui/favorites.test.tsx src/App.test.tsx
nix develop --no-update-lock-file --command bun run test:browser
nix develop --no-update-lock-file --command bun run quality
bun run mutate src/modules/launcher/policy.ts src/modules/launcher/store.ts src/modules/launcher/ui/favorites.tsx src/modules/launcher/main.ts src/App.tsx
```

`launcher-favorites` uses the real bundled production bootstrap, Query provider, App and fixed-file Router composition while browser networking is offline.
It exercises native input, add/validation/remove/reorder, concrete focus, same-profile reload, route return, recovery and denied/quota storage boundaries.
`launcher-isolated` verifies a separate scenario profile starts empty.
The suite retains reordered, recovery and unsaved screenshots outside Git.
Browser focus assertions are not Bun mutation coverage.
Mutation outcomes and any incomplete cases belong in the PR evidence, not a global score claim.

Native #8/#9, installed-ID verification, actual launch/return and physical Back remain open.
Spatial navigation, device permissions, package/security/deployment, real credentials, real HA actions, remote acceptance and final visual design remain unverified.

### Existing browser checks

`bun run test` runs isolated Bun tests, including native Preact rendering in happy-dom.
Tests sit beside Button, App, bootstrap, HomeControl, URL transport, and the build/test tooling they exercise.
`bun run test:browser` uses fresh Bun processes and explicit Bun.WebView spawn mode.
It never attaches to a personal browser.
Each case has an owned profile and HOME/XDG directories.
The parent starts an owned private D-Bus session with a filesystem socket in its disposable directory and no activatable services.
It never connects Chromium to a personal session bus.
The command proves cookie, localStorage, and IndexedDB separation at one HTTPS origin.
It imports a one-day disposable CA only into the fixture HOME's NSS database.
The same endpoint must fail in a different untrusted HOME.
No TLS-ignore flag, security override, global trust change, or real credential is used.

The parent bounds each child and kills its Linux process group after success, failure, and watchdog timeout.
Chromium setup has a separate thirty-second startup bound; the scenario watchdog starts after its first about:blank navigation succeeds.
The normal scenario bound remains fifteen seconds; the injected pending-operation probe retains its five-second bound after startup.
This avoids spending the scenario budget on the measured cold CI startup, which reached BrowserReady after 14.9 seconds.
No startup retry or browser security change is used.
Product, Button, router and storage assertions live in `tools/testing/desktop.scenarios.ts`.
They still run through `test:browser`, `quality` and CI; test assertions are not mutation targets.
The generic child retains validated dispatch, browser security, navigation, failure detection and cleanup.
Its four direct browser-child tests use the normal `browser-case.test.ts` name and run in `bun run test`, `quality`, and CI.
`browser-case.ts` owns command validation and scenario dispatch; `browser-session.ts` owns native browser creation, readiness, diagnostics, and lifecycle cleanup.
The session's beside-test exercises minimal real success, console/page errors, assertion failure, trusted setup cleanup, partial setup failure, and timeout cases.
It also checks that the owned browser terminates before the successful driver exits, without relying on the outer process-group cleanup.
These direct tests also run in normal Bun discovery, without replaying product assertions for the session's mutation target.
They cover console/page errors, assertion diagnostics, registered trust setup, and partial-setup listener cleanup.
It checks process-group liveness and recorded browser process IDs before accepting cleanup.
The timeout probe must first reach a pending browser evaluation.
Profiles, temporary directories, test trust, and certificate keys are removed.
Screenshots, process logs, page-error summaries, browser command lines/versions, and timeout diagnostics remain outside Git under the printed `/tmp/opencode/homescreen-browser-*` directory.
The overview and settings screenshots are inspection artifacts, not golden baselines.

`build` checks the resolved browser inputs and a synthetic credential canary.
The existing boundary checks reject feature/server imports from shared components and mixed renderers.
No companion implementation or schema shape changes are part of this slice.

Run targeted mutations with `bun run mutate <literal-unit-path>` inside the same Nix shell when system tools are needed.
For an explicitly selected browser-tool unit, use `bun run mutate --browser-tools tools/testing/browser-case.ts`.
This opt-in accepts exactly one literal unit among `browser.ts`, `browser-case.ts`, `browser-session.ts`, `scenario.ts`, `tls.ts`, and `process.ts` under `tools/testing`, or a lowercase hyphenated executable module under `tools/testing/fixtures`.
It rejects fixture beside-tests, helpers, invalid data, malformed names and nested paths.
It raises the per-test watchdog to 10 seconds and the selected-unit watchdog to 20 minutes.
Ordinary commands retain their 2-second and 120-second watchdogs.
Globs, empty selections, unrelated units and combined selections fail this opt-in.
Runtime errors and expired watchdogs remain incomplete, never killed mutants.
Success tests propagate unknown exceptions instead of replacing them with failed expectations.
The mutation runner's beside-tests exercise a real browser-test configuration failure and require an incomplete result.
Browser fixtures and browser-executed component behavior are not Bun mutation coverage.
Mutation results, survivors, runtime-incomplete cases, and narrow suppressions belong in the delivery evidence, not an invented app-wide score.

## Adding an owned browser scenario

`tools/testing/scenario.ts` exports the host-only `BrowserScenario` type.
Declare `export const scenarios = [...] satisfies readonly BrowserScenario[]` in `tools/testing/fixtures/<name>.ts`.
Discovery accepts lowercase hyphenated module names, not dotted test or helper filenames.
Keep helpers under `*.helper.ts` and beside-tests under `*.test.ts`.
Each declaration has a unique lowercase hyphenated `name`, a `source` under `src/**/*.browser.tsx`, and an async `setup` function.
Reserved built-in scenario names cannot be reused.
Discovery permits at most 64 host modules and 128 registered cases in total.
Paths must name regular repository files without traversal or symlink escapes.
Every discovered browser source needs a declaration, except the existing Button and App compatibility examples.

`setup({ fileUrl, directory, home, artifacts })` runs in the owned child before Chromium starts.
`fileUrl` names the built classic browser fixture.
`directory` is private disposable fixture storage; `home` is the child's isolated HOME and XDG trust context.
`artifacts` is the retained per-case diagnostic directory for secret-free screenshots and summaries.
Keep certificates, configuration and credential material in `directory` or `home`, never in `artifacts`.
Return `{ url, run(view), stop() }`.
The runner navigates to `url`, waits for document readiness, and calls `run` with its fresh `Bun.WebView`.
`stop` releases fixture servers in `finally`, including assertion failure.
The independent parent watchdog kills the process group even when setup, browser evaluation, or cleanup stalls.
It removes fixture storage, HOME and the browser profile but retains diagnostics outside Git.
Use only synthetic loopback collaborators in this desktop preparation.

`createTestCertificate(directory, home)` in `tools/testing/tls.ts` returns `{ home, caPath, tls }`.
Call it during setup to create a one-day loopback certificate and trust its CA in that isolated HOME before browser launch.
Pass `tls` to the actual fixture server; do not disable certificate verification.
Fixture host modules and their configuration never enter the browser bundle.
Runtime modules, helpers and beside-tests directly inside `tools/testing/fixtures` receive strict Bun type checks, lint and formatting.
Historical fixture data elsewhere remains excluded.
Put intentionally invalid test data in a nested data directory or a `*.data.ts` file, not an executable fixture module.
Explicit mutation targets support declared fixture modules and their direct beside-tests; missing tests and excluded data fail without a success skip.
Fixture modules use ordinary deadlines unless the explicit `--browser-tools` opt-in is supplied.
Only correctly named executable fixture modules allow standalone runtime assertions.
`valid-expect` remains enabled, and beside-tests, helpers and malformed fixture names retain `no-standalone-expect`.

This work does not complete #1, #5, #6, #7, #11, #12, or #14.
Device access, native feasibility, deployment, launch, startup, input interception, physical recovery, real feeds/entities/actions, and complete-story prerequisites remain open.
