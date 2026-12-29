import { expect } from "bun:test";
import { Schema } from "effect";
import { ExploreInput } from "@homescreen/contracts/media/main";
import { mediaResponse } from "@homescreen/tv/testing/media-fixtures";
import { serveMediaFixture } from "../media-server";
import type { BrowserScenario } from "../scenario";

const requestSchema = Schema.Struct({
  tag: Schema.Literal("Explore"),
  id: Schema.Unknown,
  payload: ExploreInput,
});
const message = Schema.decodeUnknownOption(requestSchema);

async function waitFor(view: Bun.WebView, condition: string) {
  const deadline = performance.now() + 3000;
  while (performance.now() < deadline) {
    if (await view.evaluate(`Boolean(${condition})`)) return;
    await Bun.sleep(10);
  }
  throw new Error(`Timed out waiting for ${condition}`);
}

const point = Schema.decodeUnknownSync(Schema.Struct({ x: Schema.Number, y: Schema.Number }));
const tiles = `document.querySelectorAll('#explore-results a')`;
const longTitle = "An unusually long title that wraps onto multiple lines";

function respondWithTitles(rpc: typeof requestSchema.Type) {
  const {
    id,
    payload: { page, kind, query },
  } = rpc;
  const total = query === "none" ? 0 : 100;
  const items = Array.from({ length: total ? 24 : 0 }, (_, i) => {
    const index = (page - 1) * 24 + i;
    return {
      id: (kind === "movie" ? 693134 : 84773) + index - 71,
      kind,
      title: !query && index === 1 ? longTitle : `${query || "Title"} ${index}`,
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
      exit: { _tag: "Success", value: { source: "live", total, items } },
    },
  ]);
}

interface CheckAppendInput {
  view: Bun.WebView;
  loaded: number;
  gate: ReturnType<typeof pageGate>;
}

async function checkAppend(input: CheckAppendInput) {
  const { view, loaded, gate } = input;
  const selected = `${tiles}[${loaded === 24 ? 23 : 24}]`;
  const busy = `document.querySelector('[aria-label="Loading titles"]')`;
  const layout = `Array.from(document.querySelectorAll('#explore-results li'), tile=>[tile.offsetTop,tile.offsetHeight])`;
  const boundary = `${layout}.slice(0,${loaded + 1}).map(([top,height],index)=>index===${loaded}?[top]:[top,height])`;
  if (loaded === 24) {
    await view.evaluate(`(() => {
      ${selected}.focus();
      ${tiles}[18].scrollIntoView({block:'center'});
    })()`);
  } else {
    await view.evaluate(`${tiles}[47].scrollIntoView()`);
  }
  await waitFor(view, busy);
  const reserved = await view.evaluate(layout);
  const beforeAppend = await view.evaluate(boundary);
  expect(await view.evaluate(`${layout}.length`)).toBe(loaded + 24);
  expect(await view.evaluate(`${selected}===document.activeElement`)).toBe(true);
  if (loaded === 24) {
    await view.press("ArrowLeft");
    await waitFor(view, `${tiles}[22]===document.activeElement`);
    await view.press("ArrowRight");
    await waitFor(view, `${selected}===document.activeElement`);
  }

  gate.failure.resolve();
  await waitFor(view, `document.body.innerText.includes('Titles unavailable')`);
  expect(await view.evaluate(`${tiles}.length`)).toBe(loaded);
  expect(await view.evaluate(layout)).toEqual(reserved);
  expect(await view.evaluate(`${selected}===document.activeElement`)).toBe(true);
  await view.scrollTo("[data-nav-id=explore-recovery]");
  await view.click("[data-nav-id=explore-recovery]");
  await waitFor(
    view,
    "document.activeElement.matches('[data-nav-id=explore-recovery][aria-disabled=true]')",
  );
  expect(await view.evaluate(layout)).toEqual(reserved);
  gate.retry.resolve();
  await waitFor(view, `${tiles}.length===${loaded + 24}`);
  expect(await view.evaluate(boundary)).toEqual(beforeAppend);
  await waitFor(view, `${tiles}[${loaded}]===document.activeElement`);

  expect(
    await view.evaluate(`Array.from(${tiles}, tile=>tile.querySelector('h3').textContent)`),
  ).toEqual(
    Array.from({ length: loaded + 24 }, (_, index) => (index === 1 ? longTitle : `Title ${index}`)),
  );
}

function pageGate() {
  return { failure: Promise.withResolvers<void>(), retry: Promise.withResolvers<void>() };
}

interface CheckDetailBackInput {
  view: Bun.WebView;
  detail: "#film-title" | "#show-title";
}

async function checkDetailBack(input: CheckDetailBackInput) {
  const { view, detail } = input;
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
  });
  const last = `${tiles}[71]`;
  await view.evaluate(`(() => {
    ${last}.focus();
    scrollBy({ top: -48, behavior: 'instant' });
  })()`);
  const top = await view.evaluate("scrollY");
  expect(top).toBeGreaterThan(0);
  const route = await view.evaluate("location.search");
  await view.press("Enter");
  await waitFor(view, `document.querySelector('${detail}')`);
  if (detail === "#film-title") await view.evaluate("history.back()");
  else await view.click("[data-nav-id=detail-back]");
  await waitFor(view, `${last}===document.activeElement && ${tiles}.length===72`);
  expect(await view.evaluate("scrollY")).toBe(top);
  expect(await view.evaluate("location.search")).toBe(route);
  if (detail === "#show-title") {
    await view.evaluate("history.forward()");
    await waitFor(view, `document.querySelector('${detail}')`);
    await view.evaluate("history.back()");
    await waitFor(view, `${last}===document.activeElement && ${tiles}.length===72`);
    expect(await view.evaluate("scrollY")).toBe(top);
    expect(await view.evaluate("location.search")).toBe(route);
  }
}

async function expireExploreResults(view: Bun.WebView) {
  const expired = Promise.withResolvers<void>();
  const onExpiry = () => expired.resolve();
  view.addEventListener("Emulation.virtualTimeBudgetExpired", onExpiry);
  try {
    await view.cdp("Emulation.setVirtualTimePolicy", {
      policy: "pauseIfNetworkFetchesPending",
      budget: 301_000,
    });
    await expired.promise;
  } finally {
    view.removeEventListener("Emulation.virtualTimeBudgetExpired", onExpiry);
    await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance" });
  }
}

interface CheckDelayedReturnInput {
  view: Bun.WebView;
  result: ReturnType<typeof Promise.withResolvers<void>>;
  inputAfterBack: "none" | "remote" | "pointer";
}

async function checkDelayedReturn(input: CheckDelayedReturnInput) {
  const { view, result, inputAfterBack } = input;
  const last = `${tiles}[71]`;
  await view.evaluate(`(() => {
    ${last}.focus();
    scrollBy({ top: -48, behavior: 'instant' });
  })()`);
  const top = await view.evaluate("scrollY");
  expect(top).toBeGreaterThan(0);
  const route = await view.evaluate("location.search");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#show-title')");
  await expireExploreResults(view);
  if (inputAfterBack === "none") {
    await waitFor(view, "document.activeElement.dataset.navId==='detail-back'");
    await view.press("Enter");
  } else await view.evaluate("history.back()");
  await waitFor(view, `${tiles}.length===48`);
  await waitFor(view, "document.activeElement.dataset.navId==='title-search'");
  if (inputAfterBack === "remote") {
    await view.press("ArrowDown");
    await waitFor(view, "document.activeElement.dataset.navRow==='genres'");
  }
  if (inputAfterBack === "pointer") {
    const center = point(
      await view.evaluate(`(() => {
      const bounds = document.activeElement.getBoundingClientRect();
      return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    })()`),
    );
    for (const type of ["mousePressed", "mouseReleased"])
      await view.cdp("Input.dispatchMouseEvent", {
        type,
        ...center,
        button: "left",
        clickCount: 1,
      });
  }
  const before = await view.evaluate("[document.activeElement.dataset.navId, scrollY]");
  result.resolve();
  await waitFor(view, `${tiles}.length===72`);
  await view.evaluate(
    "new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
  );
  expect(await view.evaluate("location.search")).toBe(route);
  if (inputAfterBack !== "none") {
    expect(await view.evaluate("[document.activeElement.dataset.navId, scrollY]")).toEqual(before);
  } else {
    expect(await view.evaluate(`${last}===document.activeElement`)).toBe(true);
    expect(await view.evaluate("scrollY")).toBe(top);
  }
}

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
      const poster = second.querySelector('[data-focus-ring]');
      const ring = getComputedStyle(poster);
      const margin = parseFloat(ring.outlineWidth) + parseFloat(ring.outlineOffset);
      const bounds = poster.getBoundingClientRect();
      window.firstFocusFrame = {
        focused: document.activeElement === second,
        visible: ring.outlineColor === 'rgb(136, 192, 208)' && ring.outlineStyle === 'solid',
        cleared: getComputedStyle(first.querySelector('[data-focus-ring]')).outlineColor === 'rgba(0, 0, 0, 0)',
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
       const poster = link.querySelector('[data-focus-ring]');
       const outline = getComputedStyle(poster).outlineColor;
       const cardOutlineWidth = getComputedStyle(link).outlineWidth;
      for(const node of [tile,neighbor]) for(const animation of node.getAnimations())animation.finish();
       const rect=poster.getBoundingClientRect();
       return {outline,cardOutlineWidth,scale:getComputedStyle(tile).transform,
        dim:getComputedStyle(neighbor).opacity,timing:getComputedStyle(tile).transitionDuration,
        inside:rect.left>0 && rect.right<innerWidth};
    })()`;
    const focus = await view.evaluate(style);
    expect(focus).toMatchObject({
      outline: "rgb(136, 192, 208)",
      cardOutlineWidth: "0px",
      dim: "0.65",
      inside: true,
      scale: "none",
      timing: "0s",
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
    expect(hover).toMatchObject({
      outline: "rgb(136, 192, 208)",
      cardOutlineWidth: "0px",
      inside: true,
    });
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
  const beforeFocus = await view.evaluate("location.href");
  await view.press("ArrowRight");
  await view.press("ArrowRight");
  await waitFor(
    view,
    `document.activeElement.id==='sort-tab-rating' && document.activeElement.ariaSelected==='false'`,
  );
  expect(await view.evaluate("location.href")).toBe(beforeFocus);
  expect(await view.evaluate("getComputedStyle(document.activeElement).backgroundColor")).toBe(
    "rgb(67, 76, 94)",
  );
  await view.press("Enter");
  await waitFor(view, `document.querySelector('#sort-tab-rating[aria-selected=true]')`);
  await view.click("[data-nav-id=title-search]");
  await view.type("fail");
  await waitFor(view, "document.body.innerText.includes('Titles unavailable')");
  await view.press("End");
  await view.press("ArrowRight");
  await waitFor(view, "document.activeElement.dataset.navId==='clear-search'");
  await view.press("Enter");
  await waitFor(
    view,
    "document.activeElement.type==='search' && document.activeElement.value===''",
  );
  expect(
    await view.evaluate(
      `!document.querySelector('[data-nav-id=clear-search], [data-nav-id=reset]') &&
       document.querySelector('#kind-tab-tv[aria-selected=true]')!==null &&
       document.querySelector('#sort-tab-rating[aria-selected=true]')!==null &&
       document.querySelector('[data-nav-id=genre-18][aria-pressed=true]')!==null`,
    ),
  ).toBe(true);
  await view.type("none");
  await waitFor(view, "document.body.innerText.includes('No matches')");
  expect(
    await view.evaluate("document.querySelector('[data-nav-id=explore-recovery]')"),
  ).toBeNull();
  await view.click("[data-nav-id=clear-search]");
  await waitFor(
    view,
    `document.activeElement.type==='search' && document.activeElement.value===''`,
  );
}

const exploreRoute = "new URL(location.href).searchParams.get('route')";
const titleSearch = "document.querySelector('[data-nav-id=title-search]')";

interface CheckExploreEntryInput {
  view: Bun.WebView;
  route: string;
  count: number;
  sort: "popularity" | "newest";
}

async function checkExploreEntry(input: CheckExploreEntryInput) {
  const { view, route, count, sort } = input;
  await waitFor(
    view,
    `${exploreRoute}===${JSON.stringify(route)} && ${tiles}.length===${count} &&
      ${tiles}[${count - 1}].textContent.includes('old ${count - 1}') &&
      document.querySelector('#kind-tab-tv[aria-selected=true]') &&
      document.querySelector('[data-nav-id=genre-18][aria-pressed=true]') &&
      document.querySelector('#sort-tab-${sort}[aria-selected=true]')`,
  );
  expect(await view.evaluate(`${titleSearch}.value`)).toBe("old");
}

export const scenarios = [
  {
    name: "explore",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const pages: number[] = [];
      const initial = Promise.withResolvers<void>();
      const second = pageGate();
      const third = pageGate();
      const delayed = Promise.withResolvers<void>();
      const started = Promise.withResolvers<void>();
      let returning: ReturnType<typeof Promise.withResolvers<void>> | undefined;
      const server = serveMediaFixture({
        fileUrl,
        async respond(request) {
          const rpc = message(await request.clone().json());
          if (rpc._tag === "None") return mediaResponse(request);
          const { page, kind, query } = rpc.value.payload;
          const defaultMovies = !query && kind === "movie";
          if (defaultMovies) pages.push(page);
          await initial.promise;
          const gate = page === 2 ? second : page === 3 ? third : undefined;
          if (gate && defaultMovies) {
            if (pages.filter((number) => number === page).length === 1) {
              await gate.failure.promise;
              return new Response(null, { status: 503 });
            }
            await gate.retry.promise;
          }
          if (query === "old") {
            started.resolve();
            await delayed.promise;
          }
          if (query === "older" && page === 3) await returning?.promise;
          if (query === "fail") return new Response(null, { status: 503 });
          return respondWithTitles(rpc.value);
        },
      });
      return {
        ...server,
        async stop() {
          initial.resolve();
          for (const gate of [second, third]) {
            gate.failure.resolve();
            gate.retry.resolve();
          }
          delayed.resolve();
          returning?.resolve();
          await server.stop();
        },
        async run(view) {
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
          expect(
            await view.evaluate(`(()=>{
               const [short,tall]=${tiles};
               const card=short.getBoundingClientRect();
               const longer=tall.getBoundingClientRect();
               const copy=short.lastElementChild.lastElementChild.getBoundingClientRect();
               return Math.abs(card.top-longer.top)<1 && longer.height>card.height &&
                 Math.abs(card.bottom-copy.bottom)<1;
             })()`),
          ).toBe(true);
          expect(
            await view.evaluate(`(()=>{
              const search=document.querySelector('[data-nav-id=title-search]');
              const box=search.closest('[data-focus-ring]');
              const height=box.getBoundingClientRect().height;
              const bordered=control=>getComputedStyle(control).borderTopWidth==='1px';
              return search.placeholder==='Millions of movies, tv shows, and genres to explore' &&
                bordered(box) && getComputedStyle(box).outlineOffset==='0px' &&
                [...document.querySelectorAll('#explore-controls [role=tablist]')].every(
                  tablist=>bordered(tablist) &&
                    [...tablist.querySelectorAll('[role=tab]')].every(tab=>!bordered(tab)) &&
                    Math.abs(tablist.getBoundingClientRect().height-height)<1
                ) && !document.querySelector('#explore-controls output');
            })()`),
          ).toBe(true);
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
          await checkAppend({ view, loaded: 24, gate: second });
          await checkAppend({ view, loaded: 48, gate: third });
          for (const motion of ["no-preference", "reduce"]) {
            await view.cdp("Emulation.setEmulatedMedia", {
              features: [{ name: "prefers-reduced-motion", value: motion }],
            });
            await checkDirectionalFocus(view);
          }
          await checkDetailBack({ view, detail: "#film-title" });
          expect(pages).toEqual([1, 2, 2, 3, 3]);
          await view.reload();
          await waitFor(view, `${tiles}.length===72`);
          await checkFilters(view);
          await view.click("[data-nav-id=title-search]");
          await view.type("old");
          await started.promise;
          await waitFor(
            view,
            "document.querySelector('#explore-results output')?.textContent.includes('Updating results')",
          );
          expect(await view.evaluate(`${tiles}[0]?.textContent`)).toContain("Title 0");
          expect(await view.evaluate(`${tiles}[0]?.hasAttribute('href')`)).toBe(false);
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
          await view.evaluate(`${tiles}[47].scrollIntoView()`);
          await waitFor(view, `${tiles}.length===72`);
          await checkDetailBack({ view, detail: "#show-title" });
          await waitFor(
            view,
            `document.querySelector('#kind-tab-tv[aria-selected=true]') &&
              document.querySelector('#sort-tab-rating[aria-selected=true]') &&
              document.querySelector('[data-nav-id=genre-18][aria-pressed=true]') &&
              ${input}.value==='older' &&
               ${tiles}[71].textContent.includes('older 71')`,
          );
          for (const inputAfterBack of ["none", "remote", "pointer"] as const) {
            returning = Promise.withResolvers<void>();
            await checkDelayedReturn({ view, result: returning, inputAfterBack });
          }
        },
      };
    },
  },
  {
    name: "explore-navbar",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl }) {
      const server = serveMediaFixture({
        fileUrl,
        async respond(request) {
          const rpc = message(await request.clone().json());
          return rpc._tag === "Some" ? respondWithTitles(rpc.value) : mediaResponse(request);
        },
      });
      const url = new URL(server.url);
      url.searchParams.set(
        "route",
        "/explore?kind=tv&genre=18&sort=bogus&query=old&page=3&extra=1",
      );
      return {
        ...server,
        url: url.href,
        async run(view) {
          await waitFor(view, `${tiles}.length===72`);
          const first = Schema.decodeUnknownSync(Schema.String)(await view.evaluate(exploreRoute));
          await checkExploreEntry({ view, route: first, count: 72, sort: "popularity" });
          const second = "/explore?kind=tv&genre=18&sort=newest&query=old&page=2";
          await view.evaluate(`(() => {
            const link = document.createElement('a');
            const url = new URL(location.href);
            url.searchParams.set('route', ${JSON.stringify(second)});
            link.href = url.href;
            document.body.append(link);
            link.click();
            link.remove();
          })()`);
          await checkExploreEntry({ view, route: second, count: 48, sort: "newest" });
          await view.click("[data-nav-id=title-search]");
          await view.press("End");
          await view.type("er");
          await view.evaluate("history.back()");
          await checkExploreEntry({ view, route: first, count: 72, sort: "popularity" });
          await view.evaluate("history.forward()");
          await checkExploreEntry({ view, route: second, count: 48, sort: "newest" });
          await view.evaluate("history.back()");
          await checkExploreEntry({ view, route: first, count: 72, sort: "popularity" });
          await view.click("[data-nav-id=settings]");
          await waitFor(view, "document.querySelector('[data-nav-id=settings][aria-current]')");
          const link = "document.querySelector('[data-nav-id=explore]')";
          const revisit = "/explore?kind=tv&genre=18&query=old";
          expect(await view.evaluate(`new URL(${link}.href).searchParams.get('route')`)).toBe(
            revisit,
          );
          await view.press("ArrowLeft");
          await checkExploreEntry({ view, route: revisit, count: 24, sort: "popularity" });
          expect(await view.evaluate("scrollY")).toBe(0);
          await view.click("#sort-tab-rating");
          await view.click("[data-nav-id=title-search]");
          expect(
            await view.evaluate(`(() => {
              const field = ${titleSearch};
              field.setSelectionRange(field.value.length, field.value.length);
              document.execCommand('insertText', false, 'er');
              document.querySelector('[data-nav-id=genre-18]').focus();
              const draft = field.value;
              const committed = new URL(${exploreRoute}, location.origin).searchParams.get('query');
              const settings = document.querySelector('[data-nav-id=settings]');
              settings.focus();
              settings.click();
              return { draft, committed };
            })()`),
          ).toEqual({ draft: "older", committed: "old" });
          await waitFor(view, "document.querySelector('[data-nav-id=settings][aria-current]')");
          await view.click("[data-nav-id=explore]");
          await waitFor(view, `${titleSearch}?.value==='older'`);
          await waitFor(
            view,
            `${tiles}.length===24 && ${tiles}[23].textContent.includes('older 23')`,
          );
          expect(await view.evaluate(exploreRoute)).toBe(
            "/explore?kind=tv&genre=18&sort=rating&query=older",
          );
          await view.click("[data-nav-id=clear-search]");
          await view.click("[data-nav-id=overview]");
          await waitFor(view, "document.querySelector('[data-nav-id=overview][aria-current]')");
          await view.click("[data-nav-id=explore]");
          await waitFor(view, `${titleSearch}?.value===''`);
          expect(await view.evaluate(exploreRoute)).toBe("/explore?kind=tv&genre=18&sort=rating");
          await view.click("[data-nav-id=overview]");
          await waitFor(view, "document.querySelector('[data-nav-id=overview][aria-current]')");
          await view.reload();
          await view.click("[data-nav-id=explore]");
          await waitFor(view, "document.querySelector('#kind-tab-movie[aria-selected=true]')");
          expect(await view.evaluate(exploreRoute)).toBe("/explore");
        },
      };
    },
  },
] satisfies BrowserScenario[];
