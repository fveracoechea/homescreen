# Homescreen scroll performance on the LG C3

Research checked on 2026-11-28. The TV lag and couple-second launch were reported, not reproduced.
Start with two measurements: how soon the focus ring moves after a remote press, and how long the page or rail takes to settle.
A slow settle can feel like input lag even when focus moves promptly.

## Identify the installed engine and build

LG lists the 2023 C3 with webOS TV 23. LG's developer table maps webOS TV 23 to Chromium 94 and lists `Chrome/94.0.4606.128` in its app user agent.
LG also offers webOS version upgrades on eligible models through Re:New, with availability and features varying by model.
The same developer table maps webOS TV 24 to Chromium 108, TV 25 to 120, and TV 26 to 132.
That table does not say which of those upgrades this C3 received or prove that a particular firmware runs the corresponding engine.
[C3 product support][c3], [LG Re:New][renew], [LG engine table][engine].

Record the TV's full model, webOS version, SDK version, and firmware from TV Information and `ares-device --system-info --device c3`.
Read `navigator.userAgent` in the packaged Homescreen app, not in the TV's browser app.
Record the installed package and its source commit or artifact hash.
Homescreen's app ID is `com.homescreen.launcher`; its manifest version alone does not identify a source commit.
[LG engine and version checks][engine], [LG CLI system info][cli-device], [Homescreen package](../../README.md#developer-tv-package).

## Inspect the TV app

1. Put the PC and TV on the same network. Install LG's webOS CLI on the PC.
2. Enable Developer Mode on the TV and check its session time. If not paired, add the TV as `c3` with `ares-setup-device`: port `9922`, user `prisoner`.
3. Enable **Key Server** in the Developer Mode app. Run `ares-novacom --device c3 --getkey` and enter the displayed passphrase.
4. Verify the connection with `ares-device --system-info --device c3`. Use `ares-install --device c3 --list` to verify the app ID.
5. Start the app with `ares-launch --device c3 com.homescreen.launcher`. While it is running, attach with `ares-inspect --device c3 --app com.homescreen.launcher --open`.

[LG Developer Mode setup][devmode], [LG CLI debugging guide][cli-debug].
For readable code, LG documents building a debug `.ipk` with `ares-package --no-minify`; this cannot undo minification already done by the app bundler.
Compare production packages for the timing verdict. Use matching debug packages or Console instrumentation to explain the result.

LG's Web Inspector table groups webOS TV 6.0 through 26 under latest Chrome on the PC. This includes TV 23.
The PC browser hosts the Inspector UI; it does not replace the TV's Chromium engine.
LG warns that some Chrome versions do not work with the Inspector.
Its Chrome 68 workaround is for a documented legacy frontend failure, not a requirement for C3.
If `--open` uses a non-Chromium browser, run without `--open` and use the local address the CLI prints.
If the Performance panel or a trace track is missing, use the Console and camera fallback below.
Current desktop DevTools documentation describes what to look for, not which controls this target exposes.
[LG Inspector compatibility][inspector], [LG legacy FAQ][legacy], [LG CLI implementation][cli-source], [Chrome DevTools reference][trace].

## What can make scrolling feel slow?

| What you see                                                                    | What to measure                                                                                                                                                   |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A tap takes time to change focus even when the next control is already visible. | Measure press-to-visible-focus on video. In the app, separate event timestamp to handler start, handler time, and time until the next rendering update.           |
| Focus changes promptly, but the viewport or rail takes time to catch up.        | Measure scroll start, first frame with the target fully visible, and last movement. Check whether another scroll request arrives before the current one settles.  |
| Movement starts promptly but advances in jumps.                                 | Compare frame intervals. Inspect scripting, style, layout, paint, raster, and compositing where the trace exposes them.                                           |
| Taps work; holding an arrow lags, skips, or keeps moving after release.         | Measure first-repeat delay, repeat interval, focus moves per keydown, and movement after release. Compare the number of events received with the number acted on. |

[Event Timing draft][timing], [CSSOM View scrolling algorithm][cssom], [DevTools trace guide][trace].
Event Timing covers eligible trusted key events, not `wheel` or scroll completion.
LG distinguishes the Magic Remote's 5-way arrows from its pointer and wheel, and requires 5-way support.
UI Events defines `KeyboardEvent.repeat`, but LG does not specify the DOM repeat cadence for this TV.
Measure it rather than borrowing the desktop keyboard's repeat interval.
[LG Magic Remote guide][remote], [UI Events `repeat`][repeat].

### What Homescreen does

The worktree changes noted at the start of research have since landed in [`86eb86d`][scroll-commit].
The before-state is `5fbc8bd`. Neither revision is confirmed as the installed TV build.

|              | `5fbc8bd`                                                                                                                             | `86eb86d`                                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CSS          | `motion-safe:scroll-smooth` on the carousel.                                                                                          | `* { scroll-behavior: smooth; }`, including the root and eligible scroll containers. The carousel-only class is gone. Reduced motion overrides smooth scrolling. |
| Focus reveal | Reveal the section on section changes or for section tabs. For other controls, reveal the control after the conditional section call. | Reveal the control first, except for section tabs. Then reveal its section on every call, including calls from the focused-section resize observer.              |

Both styles of reveal pass `behavior: "auto"` and `block`/`inline: "nearest"`.
`auto` follows the computed CSS behavior of the scroller; it does not force a jump.
`nearest` here is alignment, not a limit on which ancestors may scroll.
The CSSOM View draft describes a new scroll aborting an ongoing smooth scroll in the same box, when a scroll is performed.
The user agent sets the smooth scroll's duration and easing.
CSS `scroll-behavior` applies to navigation and scroll APIs, not directly to a user's wheel gesture.
One hypothesis is that control and section reveals both affect the viewport, or that repeated input interrupts motion before it settles.
The number of calls alone does not prove multiple movements. Measure offsets for the page and rail separately.
[CSS Overflow][overflow], [CSSOM View][cssom].

Other costs worth checking in a trace:

- [`focus.ts`](../../apps/tv/src/modules/navigation/focus.ts#L15) scans navigation controls and reads computed ancestor styles during arrow handling. `focusin` scans the controls again after `.focus({ preventScroll: true })`. No `event.repeat` check in this arrow handler limits that work. A long handler or style recalculation would be evidence; the code alone is not.
- The [carousel](../../apps/tv/src/components/carousel/carousel.tsx#L21) uses native horizontal overflow and mandatory snap. Its passive `scroll` listener still reads dimensions and writes the thumb's width and transform. Check whether that callback or snapping accounts for the measured cost.
- The [focus styles](../../apps/tv/src/styles.css#L157) and [card](../../apps/tv/src/components/card/card.tsx#L8) include a short outline fade, card lift, and shadow. The [backdrop](../../apps/tv/src/components/backdrop/backdrop.tsx) uses large artwork and gradient overlays. These are candidates for paint or raster work, not proof of expensive effects. Google recommends `transform` and `opacity` for motion that can run at the compositing stage. They do not make large textures, image decoding, or other styles free. Blurred shadows and filters can cost more to paint; avoid adding `will-change` to every tile. [Google's animation guide][animation].

## On-TV benchmark

1. Use the packaged production build. Keep picture settings, viewport, device pixel ratio, home sections, remote, and data fixed.
   Note the CSS viewport and device pixel ratio from the app instead of assuming 4K UI rendering from the panel spec. [LG app resolution][resolution].
2. Pick a fixed start control and three routes through the UI: one Right tap with both cards visible; one Right tap across the rail's visible edge; one Down tap that crosses sections and moves the page.
   Test in 5-way mode. Reset focus and scroll offsets before each trial.
   Add a two-second Right hold from the same rail position. Record a wheel pass separately.
3. Wait for visible data and artwork before the warm runs. Record 20 taps per case and five holds per build.
   Alternate A/B blocks and reverse the order once. Keep first-touch and cold runs separate.
   Film the remote and screen together at 120 or 240 fps if available, with Inspector detached for timing runs.
   Count frames from the visible press to first focus change, first scroll movement, full visibility, and last movement. The press frame is an estimate, not an electrical key-switch measurement.
4. In a separate diagnostic pass, record a short Performance trace if available. Look at the main thread around `keydown`, `focusin`, and `scroll`.
   Inspect frame, raster, or paint tracks if the Inspector exposes them. Keep advanced paint instrumentation off for the first trace.
   If available, use Paint Flashing in a separate pass to identify repaint regions. [Chrome DevTools reference][trace].
5. In a lightweight fallback probe, buffer timestamps in memory and dump them after each run.
   Record `keydown`/`keyup` with `key`, `repeat`, `timeStamp`, and `performance.now()`. Mark handler start/end and `focusin` with the focused `data-nav-id`.
   Sample root `scrollTop` and the tested rail's `scrollLeft` on `requestAnimationFrame` during the window. Treat the last offset change followed by 150 ms of stable samples as an estimate of settling.
   `requestAnimationFrame` samples show callback cadence, not actual display frames. Use video for visible response and the physical input path.
   Feature-detect `PerformanceObserver.supportedEntryTypes` for `event`; reported entries are thresholded and rounded. Missing entries are not zero delay. Do not require `interactionId` on older engines.
   Do not depend on `scrollend` (Chrome 114) or `scrollIntoView({ container: "nearest" })` (Chrome 140) for this benchmark. [Event Timing][timing], [Chrome 114][scrollend], [Chrome 140][container].
6. Compare median and p90 for the tap metrics. Report repeat onset, moves per hold, and release-to-settle separately.
   Log focus misses, clipping, and overshoot. An already-visible tap with no offset change has no scroll-start sample.
   Match the packaged build, content, CSS viewport, and input type on desktop where possible. Compare arrow to arrow, not a TV arrow to a desktop trackpad.
   Use desktop to check the app path, not as a timing proxy. CPU throttling is relative to the host and does not reproduce the TV's render pipeline or remote. [Chrome throttling notes][trace], [ADR-0004](../adr/0004-build-the-desktop-preview-for-fixed-file-loading.md).

### A/B order and what would count as evidence

Use temporary variants. Keep `86eb86d` as the named baseline when it matches the tested build.

1. **Scroll behavior only.** Change the root and tested rail to `scroll-behavior: auto`, leaving focus styling and reveal calls alone.
   If this mainly reduces time to full visibility and settle, the smooth scroll contributes to the perceived lag.
   Try instant root plus smooth rail next if that preserves the desired experience.
2. **Reveal policy only.** Hold the CSS fixed. Compare current control-first/section-every-time behavior with a section-change-or-tab policy.
   If it helps same-section holds, isolate call order separately from how often the section call runs.
   Check tabs, the return path, and focus visibility at page and rail edges.
3. **Repeat handling only.** Compare the current behavior with a diagnostic repeat-ignored build for held arrows.
   A tap must still work immediately. If repeat load proves material, test a bounded repeat rate or one latest repeat per frame rather than dropping all holds in production.
   Count accepted moves and verify no work continues after release. Do not delay the initial press.
4. **Paint and scroll extras.** Keep scroll behavior and input fixed. First compare an immediate, static focus outline with the animated card styles.
   Then isolate shadow, thumb updates, snapping, or backdrop artwork one at a time based on the trace.
   For a horizontal-only problem, try removing both thumb and listener. If that helps, cache dimensions on resize/content changes and update only the transform during scroll.
   If needed, compare normal artwork with same-size local placeholders in a separate test.
   Look for better frame cadence without changes in focus handling. Keep the focus indicator visible in every variant.

## Does fetching explain the launch wait?

It can delay the highlight and recommendations. The source does not show a media fetch that blocks the initial header.
[`index.html`](../../apps/tv/index.html) starts with an empty `#app`, local CSS, and a deferred `main.js`.
[`main.tsx`](../../apps/tv/src/main.tsx) creates the query client and renders without awaiting media.
[`App.tsx`](../../apps/tv/src/App.tsx#L79) renders Home and Settings navigation outside the route.
[`Home`](../../apps/tv/src/modules/discovery/ui/home.tsx#L60) renders the Apps section independently of recommendations.
On a cache miss the highlight needs trending, then the selected item's details, then the [backdrop image](../../apps/tv/src/components/backdrop/backdrop.tsx#L26).
[`collections.tsx`](../../apps/tv/src/modules/discovery/ui/collections.tsx) defers the trailers and popular rails.
In a desktop Happy DOM probe of the real entry point, Home/Settings and Your Apps rendered while stubbed media requests remained pending. The highlight did not render.
That establishes which UI can render without media. It does not establish how quickly the TV renders it.

The full [show](../../apps/server/src/modules/media-catalog/main.ts#L27) and [film](../../apps/server/src/modules/media-catalog/main.ts#L83) detail handlers each await five parallel upstream calls.
The highlight does not need credits, videos, or providers.
If the detail stage is slow, render the [list item's title and artwork](../../apps/server/src/modules/media-catalog/normalize.ts#L26) first and add metadata later.
Consider a smaller endpoint only if traces show a benefit.
If artwork is the slow stage, try an appropriately sized asset. [`MediaImage`](../../apps/tv/src/components/media-image/media-image.tsx#L55) uses the full TMDB `original` backdrop above a 1280 CSS-pixel viewport.

A local production build produced 247,513 bytes of `main.js`, 27,009 bytes of CSS, and 348 bytes of HTML.
The bundle is one minified classic script with eager routes. These are file sizes, not TV load or execution timings. [ADR-0004](../adr/0004-build-the-desktop-preview-for-fixed-file-loading.md).

Film launch-to-header, launch-to-first-successful-D-pad move, and launch-to-highlight-art separately.
Compare five closed-app launches with five resumes. Record whether the recommendations and artwork were already cached.
Use page startup marks and the Network waterfall to separate bundle execution and initial render from data and artwork.
A trace started after attach, or a page reload, will not capture the system's pre-page launch time.
Repeat against an immediate local fixture with the same data and image dimensions when available.
If only the highlight arrives sooner, fetching explains content readiness but not the first usable UI.

## Verification boundary

This note checks primary documentation and repository source. `ares-inspect` was not on this session's `PATH`.
No TV or desktop timing run, on-device trace, firmware check, or A/B result is claimed.

[c3]: https://www.lg.com/us/support/product/lg-OLED65C3AUA.AUS
[renew]: https://www.lg.com/de/webos-smart-tv/webos/
[engine]: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
[devmode]: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
[cli-device]: https://webostv.developer.lge.com/develop/tools/cli-dev-guide#ares-device
[cli-debug]: https://webostv.developer.lge.com/develop/tools/cli-dev-guide#debug-the-web-app
[inspector]: https://webostv.developer.lge.com/develop/getting-started/app-debugging#web-inspector
[legacy]: https://webostv.developer.lge.com/faq/debugging-web-inspector-not-working-chrome-v80
[cli-source]: https://github.com/webos-tools/cli/blob/master/lib/inspect.js
[remote]: https://webostv.developer.lge.com/develop/guides/magic-remote
[repeat]: https://w3c.github.io/uievents/#dom-keyboardevent-repeat
[timing]: https://www.w3.org/TR/event-timing/
[cssom]: https://www.w3.org/TR/cssom-view-1/#scrolling
[overflow]: https://www.w3.org/TR/css-overflow-3/#smooth-scrolling
[animation]: https://web.dev/articles/animations-guide
[trace]: https://developer.chrome.com/docs/devtools/performance/reference
[resolution]: https://webostv.developer.lge.com/develop/specifications/app-resolution
[scrollend]: https://developer.chrome.com/blog/chrome-114-beta#the_scrollend_event
[container]: https://developer.chrome.com/release-notes/140#scrollintoview_container_option
[scroll-commit]: https://github.com/fveracoechea/homescreen/commit/86eb86db598e0627b10b3e879e6ed780751f48d3
