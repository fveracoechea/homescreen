import { expect } from "bun:test";
import { Schema } from "effect";
import { ExploreInput } from "@homescreen/contracts/media/main";
import { mediaResponse } from "@homescreen/tv/testing/media-fixtures";
import { serveMediaFixture } from "../media-server";
import type { BrowserScenario } from "../scenario";

const message = Schema.decodeUnknownOption(
  Schema.Struct({
    tag: Schema.Literal("Explore"),
    id: Schema.Unknown,
    payload: ExploreInput,
  }),
);

async function waitFor(view: Bun.WebView, condition: string) {
  await view.evaluate(`new Promise((resolve,reject)=>{
    const end=Date.now()+3000;
    function check(){
      if(${condition}) resolve(true);
      else if(Date.now()>end) reject(new Error(${JSON.stringify(condition)}));
      else requestAnimationFrame(check);
    }
    check();
  })`);
}

const point = Schema.decodeUnknownSync(Schema.Struct({ x: Schema.Number, y: Schema.Number }));

async function checkDirectionalFocus(view: Bun.WebView) {
  await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
  await view.press("Tab");
  await view.evaluate(`(() => {
    const [first, second, hidden, disabled, removed, original] =
      document.querySelectorAll('#explore-results a');
    const removedTile = removed.parentElement;
    const replacement = original.cloneNode(true);
    replacement.dataset.navId = 'replacement-poster';
    first.focus({ preventScroll: true });
    second.addEventListener('focus', () => {
      hidden.parentElement.style.display = 'none';
      disabled.setAttribute('aria-disabled', 'true');
      removed.replaceWith(document.createComment('removed poster'));
      original.replaceWith(replacement);
    }, { once: true });
    window.restorePosters = () => {
      hidden.parentElement.style.removeProperty('display');
      disabled.removeAttribute('aria-disabled');
      removedTile.replaceChildren(removed);
      replacement.replaceWith(original);
      delete window.restorePosters;
    };
    delete window.firstFocusFrame;
    second.addEventListener('focus', () => requestAnimationFrame(() => {
      const ring = getComputedStyle(second);
      const margin = parseFloat(ring.outlineWidth) + parseFloat(ring.outlineOffset);
      const bounds = second.getBoundingClientRect();
      window.firstFocusFrame = {
        focused: document.activeElement === second,
        visible: ring.outlineColor === 'rgb(136, 192, 208)' && ring.outlineStyle === 'solid',
        cleared: getComputedStyle(first).outlineColor === 'rgba(0, 0, 0, 0)',
        unclipped: bounds.left >= margin && bounds.right + margin <= innerWidth &&
          bounds.top >= margin && bounds.bottom + margin <= innerHeight,
      };
    }), { once: true });
  })()`);
  const arrow = { key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 };
  try {
    await view.cdp("Input.dispatchKeyEvent", { ...arrow, type: "keyDown", autoRepeat: false });
    await waitFor(view, "window.firstFocusFrame !== undefined");
    expect(await view.evaluate("window.firstFocusFrame")).toEqual({
      focused: true,
      visible: true,
      cleared: true,
      unclipped: true,
    });
    await view.cdp("Input.dispatchKeyEvent", { ...arrow, type: "keyDown", autoRepeat: true });
    await view.cdp("Input.dispatchKeyEvent", { ...arrow, type: "keyUp" });
    expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("replacement-poster");
    await view.evaluate("new Promise(resolve => setTimeout(resolve, 300))");
    expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("replacement-poster");
    await view.press("ArrowDown");
    expect(await view.evaluate("document.activeElement.dataset.navRow")).toBe("posters-1");
    expect(await view.evaluate("document.activeElement.dataset.navAction")).toBe("5");
  } finally {
    await view.evaluate("window.restorePosters()");
  }
}

async function posterStates(view: Bun.WebView, selector: string) {
  const target = `document.querySelector(${JSON.stringify(selector)})`;
  const states = [];
  for (const motion of ["no-preference", "reduce"]) {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: motion }],
    });
    await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
    await view.press("Tab");
    await view.evaluate(`${target}.focus()`);
    const style = `(()=>{
      const link=${target}, tile=link.closest('li'), neighbor=tile.nextElementSibling;
      const outline = getComputedStyle(link).outlineColor;
      for(const node of [tile,neighbor]) for(const animation of node.getAnimations())animation.finish();
      const rect=link.getBoundingClientRect();
      return {outline,scale:getComputedStyle(tile).transform,
        dim:getComputedStyle(neighbor).opacity,timing:getComputedStyle(tile).transitionDuration,
        inside:rect.left>0 && rect.right<innerWidth};
    })()`;
    const focus = await view.evaluate(style);
    expect(focus).toMatchObject({
      outline: "rgb(136, 192, 208)",
      dim: "0.75",
      inside: true,
      scale: motion === "reduce" ? "none" : "matrix(1.04, 0, 0, 1.04, 0, 0)",
    });
    await view.evaluate(`${target}.blur()`);
    const center = point(
      await view.evaluate(
        `(()=>{const r=${target}.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`,
      ),
    );
    await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", ...center });
    await waitFor(view, `${target}.matches(':hover')`);
    const hover = await view.evaluate(style);
    expect(hover).toMatchObject({ outline: "rgb(136, 192, 208)", inside: true });
    states.push({ focus, hover });
  }
  return states;
}

async function checkFilters(view: Bun.WebView) {
  await view.scrollTo("[data-nav-id=genre-18]");
  await view.click("[data-nav-id=genre-18]");
  await view.click("#kind-tab-tv");
  await waitFor(
    view,
    `document.querySelector('[data-nav-id=genre-18][aria-pressed=true]') && document.querySelector('#kind-tab-tv[aria-selected=true]')`,
  );
  await view.press("ArrowRight");
  await view.press("ArrowRight");
  await waitFor(
    view,
    `document.activeElement.id==='sort-tab-rating' && document.activeElement.ariaSelected==='true'`,
  );
  expect(await view.evaluate("getComputedStyle(document.activeElement).outlineStyle")).toBe("none");
  await view.click("[data-nav-id=reset]");
  await waitFor(
    view,
    `document.activeElement.type==='search' && !document.querySelector('[data-nav-id=reset]')`,
  );
  expect(await view.evaluate("document.querySelector('#kind-tab-tv').ariaSelected")).toBe("true");
  await view.type("fail");
  await waitFor(view, "document.body.innerText.includes('Titles unavailable')");
  await view.click("[data-nav-id=reset]");
  await view.type("none");
  await waitFor(view, "document.body.innerText.includes('No matches')");
  expect(await view.evaluate("document.activeElement.type")).toBe("search");
  await view.click("[data-nav-id=explore-recovery]");
  await waitFor(
    view,
    `document.activeElement.type==='search' && document.activeElement.value===''`,
  );
}

export const scenarios = [
  {
    name: "explore",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const pages: number[] = [];
      const initial = Promise.withResolvers<void>();
      const nextPage = Promise.withResolvers<void>();
      const delayed = Promise.withResolvers<void>();
      const started = Promise.withResolvers<void>();
      const server = serveMediaFixture({
        fileUrl,
        async respond(request) {
          const rpc = message(await request.clone().json());
          if (rpc._tag === "None") return mediaResponse(request);
          const {
            id,
            payload: { page, kind, query },
          } = rpc.value;
          if (!query && kind === "movie") pages.push(page);
          await initial.promise;
          if (page === 2) await nextPage.promise;
          if (query === "old") {
            started.resolve();
            await delayed.promise;
          }
          if (query === "fail") return new Response(null, { status: 503 });
          const total = query === "none" ? 0 : 100;
          const items = Array.from({ length: total ? 24 : 0 }, (_, i) => {
            const index = (page - 1) * 24 + i;
            return {
              id: 693134 + index - 71,
              kind,
              title: `${query || "Title"} ${index}`,
              poster: null,
              artwork: null,
              overview: "",
              trailer: null,
              rating: 8.1,
              year: "2026",
            };
          });
          return Response.json([
            {
              _tag: "Exit",
              requestId: id,
              exit: {
                _tag: "Success",
                value: {
                  source: "live",
                  total,
                  items,
                },
              },
            },
          ]);
        },
      });
      return {
        ...server,
        async stop() {
          initial.resolve();
          nextPage.resolve();
          delayed.resolve();
          await server.stop();
        },
        async run(view) {
          const tiles = `document.querySelectorAll('#explore-results a')`;
          await waitFor(view, "document.querySelector('[data-nav-id=trending-movie-693134]')");
          const home = await posterStates(view, "[data-nav-id=trending-movie-693134]");
          await view.evaluate("document.querySelector('[data-nav-id=screen-tabs]').focus()");
          await view.press("ArrowRight");
          await waitFor(view, "document.querySelector('[data-nav-id=explore][aria-current]')");
          await view.press("ArrowDown");
          await waitFor(
            view,
            "document.activeElement.type==='search' && document.querySelector('[aria-label=\"Loading titles\"]')",
          );
          initial.resolve();
          await waitFor(view, `${tiles}.length===24`);
          await Bun.write(`${artifacts}/explore.png`, await view.screenshot());
          for (const column of [1, 6]) {
            expect(await posterStates(view, `#explore-results li:nth-child(${column}) a`)).toEqual(
              home,
            );
          }
          await view.scrollTo("[data-nav-id=title-search]");
          await view.click("[data-nav-id=title-search]", { timeout: 2000 });
          await view.press("Enter");
          await waitFor(view, `${tiles}[0]===document.activeElement`);
          await view.evaluate(`${tiles}[23].focus()`);
          await waitFor(
            view,
            `document.querySelectorAll('#explore-results li[aria-hidden=true]').length===24`,
          );
          const layout = `Array.from(document.querySelectorAll('#explore-results li'), tile=>[tile.offsetTop,tile.offsetHeight])`;
          const reserved = await view.evaluate(layout);
          expect(await view.evaluate(`${tiles}[23]===document.activeElement`)).toBe(true);
          nextPage.resolve();
          await waitFor(view, `${tiles}.length===48`);
          expect(await view.evaluate(layout)).toEqual(reserved);
          expect(await view.evaluate(`${tiles}[23]===document.activeElement`)).toBe(true);
          await view.evaluate(`${tiles}[47].scrollIntoView()`);
          await waitFor(view, `${tiles}.length===72`);
          for (const motion of ["no-preference", "reduce"]) {
            await view.cdp("Emulation.setEmulatedMedia", {
              features: [{ name: "prefers-reduced-motion", value: motion }],
            });
            await checkDirectionalFocus(view);
          }
          await view.evaluate(`${tiles}[71].focus()`);
          const top = await view.evaluate("scrollY");
          await view.press("Enter");
          await waitFor(view, "document.querySelector('#film-title')");
          await view.evaluate("history.back()");
          await waitFor(view, `${tiles}[71]===document.activeElement`);
          expect(await view.evaluate("scrollY")).toBe(top);
          expect(pages).toEqual([1, 2, 3]);
          await view.reload();
          await waitFor(view, `${tiles}.length===72`);
          await checkFilters(view);
          await view.type("old");
          await started.promise;
          await view.type("er");
          await waitFor(view, `${tiles}[0]?.textContent.includes('older 0')`);
          delayed.resolve();
          await view.evaluate(
            "new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
          );
          expect(await view.evaluate(`${tiles}[0].querySelector('h3').textContent`)).toBe(
            "older 0",
          );
          await view.reload();
          await waitFor(
            view,
            `${tiles}[0]?.textContent.includes('older 0') && ${tiles}.length===24`,
          );
          expect(await view.evaluate("document.querySelector('input').value")).toBe("older");
          await view.scrollTo("[data-nav-id=title-search]");
          await view.click("[data-nav-id=title-search]");
          await view.press("End");
          await view.press("ArrowLeft");
          expect(await view.evaluate("document.activeElement.selectionStart")).toBe(4);
          await view.press("ArrowDown");
          expect(await view.evaluate("document.activeElement.dataset.navRow")).toBe("genres");
          await view.evaluate(`${tiles}[23].focus()`);
          await waitFor(
            view,
            `${tiles}.length===48 && ${tiles}[47].textContent.includes('older 47')`,
          );
          await view.evaluate(`(() => {
            const link = document.createElement('a');
            const url = new URL(location.href);
            url.searchParams.set('route', '/explore?query=other');
            link.href = url.href;
            document.body.append(link);
            link.click();
            link.remove();
          })()`);
          const input = "document.querySelector('[data-nav-id=title-search]')";
          await waitFor(view, `${tiles}[0]?.textContent.includes('other 0')`);
          expect(await view.evaluate(`${input}.value`)).toBe("other");
          await view.evaluate("history.back()");
          await waitFor(
            view,
            `${tiles}.length===48 && ${tiles}[47].textContent.includes('older 47')`,
          );
          expect(await view.evaluate(`${input}.value`)).toBe("older");
        },
      };
    },
  },
] satisfies BrowserScenario[];
