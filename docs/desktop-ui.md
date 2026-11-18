# Desktop-local favorites

Overview provides a desktop-local favorites editor through `Launcher.UI.Favorites`.
This is partial delivery of #10 under #1, not completion of either story or a change to their dependencies.
See [development commands](../README.md#development) and [ADR-0004](adr/0004-build-the-desktop-preview-for-fixed-file-loading.md) for the desktop preview setup and compatibility limits.

## Editing and storage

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

## Desktop keyboard navigation

`Navigation.UI.Scope` adds semantic arrows without changing native Tab order or list/form semantics.
Left/right move within the shell strip or a favorite's action group, including when controls wrap at narrow desktop widths.
Up/down visit logical rows and retain the same action when enabled, otherwise the row's first enabled control.
Edges do not wrap or scroll the page; successful moves focus the actual control and scroll it into view with nearest alignment.
Inputs keep all caret arrows; Tab exits them.
Modified, composing and already-handled keys remain native, as do Enter/Space, browser history and pointer focus.
Each repeated keydown moves once, without held-key timers or geometry selection.
Route-content focus memory lasts only for the mounted session; history returns resolve missing favorites to next, previous, then first input.
Intentional shell-link and pointer focus remain in place, and initial load does not move focus before the first Tab.
Launcher alone restores focus after editing or external removal.
This is desktop keyboard preparation, not arbitrary spatial navigation, physical Back/repeat/release or app-return/dialog acceptance.

## Verification and remaining gates

Run the owned isolated tests and full bundled browser suite:

```sh
bun run test apps/tv/src/modules/launcher/main.test.tsx apps/tv/src/modules/launcher/policy.test.ts apps/tv/src/modules/launcher/store.test.ts apps/tv/src/modules/launcher/ui/favorites.test.tsx apps/tv/src/App.test.tsx
nix develop --no-update-lock-file --command bun run test:browser
nix develop --no-update-lock-file --command bun run quality
bun run mutate apps/tv/src/modules/launcher/policy.ts apps/tv/src/modules/launcher/store.ts apps/tv/src/modules/launcher/ui/favorites.tsx apps/tv/src/modules/launcher/main.ts apps/tv/src/App.tsx
```

`launcher-favorites` uses the real bundled production bootstrap, Query provider, App and fixed-file Router composition while browser networking is offline.
It exercises native input, add/validation/remove/reorder, concrete focus, same-profile reload, route return, recovery and denied/quota storage boundaries.
`launcher-isolated` verifies a separate scenario profile starts empty.
The suite retains reordered, recovery and unsaved screenshots outside Git.
Browser focus assertions are not Bun mutation coverage.
Mutation outcomes and any incomplete cases belong in the PR evidence, not a global score claim.

Native #8/#9, installed-ID verification, actual launch/return and physical Back remain open.
Spatial navigation, device permissions, package/security/deployment, real credentials, real HA actions, remote acceptance and final visual design remain unverified.
