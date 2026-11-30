# Anchored content rails in Prime Video on LG webOS

Research checked on 2026-11-30.
The owner reports that successive cards in a Prime Video rail on an LG C3 settle into the leftmost slot.
No tests on the TV or inspection of the installed app were performed.

**A card settling at the left edge tells us where the rail stops, not how it moves.**
Browser-native scrolling and a translated track can both produce that result.
The report does not say whether the focus ring travels with the new card or stays at the anchor while cards move beneath it.
Treat the focused item's identity, its final screen position, and the ring's motion as separate decisions.
The anchor gives the viewer one place to look, but it can also move the rail even when the next card is already visible.

## What the public evidence shows

- **LG webOS.** LG lists Prime Video for the C3, but its product page does not describe how the app draws or moves a rail. [LG C3 product page][lg-c3].
  Prime Video principal engineer Alexandru Ene includes LG TVs in the living-room client family in his October 2025 interview at 17:17 to 19:16.
  He also says some devices still receive JavaScript pages at 47:09 to 48:08. [Interview][interview], [timestamped transcript][transcript].
  The sources do not identify the client's code path on this C3, its rail alignment rules, or its focus ring behavior.
- **Prime Video's custom engine.** Ene's 2024 QCon talk describes horizontally scrollable row-list widgets, engine-owned focus and layout, and a Rust/WebAssembly scene engine with a native C++ rendering backend.
  He says the collections page had moved to the Rust SDK by the time of the talk.
  On that documented rendering path, rail motion is not a choice between CSS `transform` and DOM scrolling.
  The talk does not specify whether Prime Video offsets a parent node, moves individual cards, or uses a different positioning rule. [QCon session][qcon], [Ene's talk, "Prime Video App" and "UI Code"][talk].
- **Performance evidence.** Amazon reports that moving low-level rendering to a separate Wasm thread cut average frame time from 28 ms to 18 ms on an unnamed mid-range TV. [Amazon Science][science].
  Ene says the first change improved motion but did little for button response.
  He reports about 247 ms versus 33 ms for collections-page input latency on an unnamed low-end device after the UI rewrite. [Ene's talk, "The Good Parts"][talk].
  Neither result measures the C3 or isolates a carousel animation technique.
- **A separate Amazon platform.** Vega's carousel docs explicitly call the behavior `anchored` when successive D-pad targets take the initial item's position.
  Vega's `pinned` mode uses a chosen offset in the middle of the list and lets focus move near the ends.
  Amazon's sample says Vega's carousel scrolls on native threads and recycles items.
  This is a direct example of the interaction, not evidence that Prime Video uses Vega on LG. [Vega API][vega], [Amazon's Vega sample][vega-sample].
- **LG's web-app environment.** LG lists Chromium 94 for webOS TV 23 and Chromium 132 for webOS TV 26.
  That tells us what to test for a web app such as Homescreen, not which renderer Prime Video uses. [LG web engine table][lg-engine].

No reviewed public source identifies a CSS transform, a browser scroll offset, or the exact scene offset used by the reported Prime Video rail.

## Two ways to build the same interaction on the web

### Browser-native scroll to the start

Move focus to the next real link with `focus({ preventScroll: true })`.
Then scroll the rail itself to the focused card's start position, minus the desired inset.
Use `scrollTo({ left: ... })` on that rail so horizontal movement cannot also scroll an ancestor.
The examples here assume left-to-right layout; the product rule is alignment at the inline start.
[HTML focus API][html-focus], [CSSOM View `scrollTo()`][scroll-to].

`scroll-snap-align: start` sets where an item can snap; it does not tell the rail to move on every arrow press.
`scroll-padding` changes the snap inset but does not add room beyond the last card.
If the last card cannot reach the anchor, let the target clamp or add enough trailing space to reach it.
Clamping keeps more cards visible at the end; padding keeps the last card at the anchor and leaves blank space to its right.
[CSS Scroll Snap: alignment][snap-align], [padding][snap-padding], [unreachable positions][snap-end].

Native overflow retains browser scrolling for gestures.
The browser chooses smooth scroll timing and can interrupt it when a new scroll starts in the same rail.
Chromium can handle some scrolling on the compositor thread, so browser scrolling is not inherently slower than translation.
[Chrome gesture guidance][chrome-gestures], [CSSOM View scrolling][scrolling], [Chromium input and compositing][chrome-scroll].

### Translate a clipped track

Keep the same focused item and target offset, but move one inner track with `transform: translateX(-offset)`.
For equal-width cards, the offset can come from the item index and card step, including the gap.
For variable widths, cache item starts and update them when the layout changes.
Use a non-scrolling clip, such as `overflow: clip` on both axes, to keep browser scroll from fighting the track offset.
`overflow: hidden` still permits programmatic scrolling. [CSS Transforms][transforms], [CSS Overflow][overflow].

This approach gives the app control over easing, rapid retargeting, and the end of the rail.
It also leaves the app responsible for revealing clipped links on Tab, handling pointer and wheel input, and keeping the progress indicator in sync.
Keep real link focus rather than replacing it with a visual ring.
Transform animation can run on the compositor, but artwork, clipping, and other work can still cost time.
[HTML focus API][html-focus], [CSS Overflow][overflow], [Chrome animation guidance][animation].

## What to try in Homescreen

Homescreen already [scrolls the rail natively with start snapping][carousel] and [translates only its progress thumb][thumb].
The [direction resolver][direction] finds the next sibling, and the [arrow handler][keydown] moves real focus with `preventScroll`.
The [`focusin` path][focusin] requests [nearest alignment for the card and its section][reveal].
That permits a visible card to receive focus without moving the rail. [CSSOM View `scrollIntoView()`][into-view].

1. Try start alignment only on the [Trending rail][trending], which uses [real links][links].
   Keep the page's vertical reveal separate from the rail's horizontal move.
2. Preserve or deliberately change the [tested wrap behavior][wrap].
   Try both ends of the rail, quick taps, held arrows, pointer and Tab input, and reduced motion.
   Derive each move from the next focused item, not the current animation offset.
   Under reduced motion, keep focus and alignment but skip the animated travel. [Media Queries][reduced-motion].
3. Compare the current rail with the start-aligned native version on the C3.
   Measure press-to-first-visible-focus and time to settle separately using the [on-TV benchmark](lg-c3-scroll-performance.md#on-tv-benchmark).
   Try a translated track only if the native version misses the target for timing or motion control.
   For a fair comparison, use the same anchor, focus behavior, artwork, and input sequence.

[lg-c3]: https://www.lg.com/uk/tvs-soundbars/smart-tvs/oled48c34la/
[interview]: https://corrode.dev/podcast/s05e01-prime-video/
[transcript]: https://letscast.fm/podcasts/rust-in-production-82281512/episodes/prime-video-with-alexandru-ene/player.json
[qcon]: https://qconsf.com/presentation/nov2024/rebuilding-prime-video-ui-rust-and-webassembly
[talk]: https://www.infoq.com/presentations/prime-video-rust/
[science]: https://www.amazon.science/blog/how-prime-video-updates-its-app-for-more-than-8-000-device-types
[vega]: https://developer.amazon.com/docs/vega-api/0.23/vega-carousel#selection-strategy
[vega-sample]: https://github.com/AmazonAppDev/vega-scrolling-sample#carousel
[lg-engine]: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine#web-engine
[html-focus]: https://html.spec.whatwg.org/multipage/interaction.html#dom-focus-dev
[scroll-to]: https://drafts.csswg.org/cssom-view/#dom-element-scrollto
[snap-align]: https://drafts.csswg.org/css-scroll-snap-1/#scroll-snap-align
[snap-padding]: https://drafts.csswg.org/css-scroll-snap-1/#scroll-padding
[snap-end]: https://drafts.csswg.org/css-scroll-snap-1/#unreachable
[chrome-gestures]: https://developer.chrome.com/docs/modern-web-guidance/guides/user-experience/natural-interactions#make_horizontal_scrollers_swipeable
[scrolling]: https://drafts.csswg.org/cssom-view/#scrolling
[chrome-scroll]: https://developer.chrome.com/blog/inside-browser-part4
[transforms]: https://drafts.csswg.org/css-transforms-1/#transform-rendering
[overflow]: https://drafts.csswg.org/css-overflow-3/#valdef-overflow-clip
[animation]: https://web.dev/articles/animations-guide
[carousel]: ../../apps/tv/src/components/carousel/carousel.tsx#L21-L46
[thumb]: ../../apps/tv/src/components/carousel/carousel.tsx#L76-L89
[direction]: ../../apps/tv/src/modules/navigation/direction.ts#L11-L20
[keydown]: ../../apps/tv/src/modules/navigation/focus.ts#L190-L206
[focusin]: ../../apps/tv/src/modules/navigation/focus.ts#L155-L165
[reveal]: ../../apps/tv/src/modules/navigation/focus.ts#L56-L65
[into-view]: https://drafts.csswg.org/cssom-view/#dom-element-scrollintoview
[trending]: ../../apps/tv/src/modules/discovery/ui/collections.tsx#L45-L47
[links]: ../../apps/tv/src/modules/discovery/ui/live-rail.tsx#L97-L119
[wrap]: ../../packages/tooling/src/testing/fixtures/navigation.scenarios.ts#L142-L178
[reduced-motion]: https://drafts.csswg.org/mediaqueries-5/#prefers-reduced-motion
