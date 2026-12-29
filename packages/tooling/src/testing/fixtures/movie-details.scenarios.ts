import { expect } from "bun:test";
import { Schema } from "effect";

const decodeNumber = Schema.decodeUnknownSync(Schema.Finite);
const decodePoint = Schema.decodeUnknownSync(Schema.Struct({ x: Schema.Finite, y: Schema.Finite }));

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Media condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}

interface AssertDetailsInput {
  view: Bun.WebView;
  artifacts: string;
  width: number;
  height: number;
}

export async function assertDetails(input: AssertDetailsInput) {
  const { view, artifacts, width, height } = input;
  await view.resize(width, height);
  await waitFor(view, "document.querySelector('[data-nav-id=trending-movie-693134]')!==null");
  await view.evaluate("document.querySelector('[data-nav-id=trending-movie-693134]').focus()");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#film-title')!==null");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("detail-back");
  expect(
    await view.evaluate(`(() => {
      const back = document.activeElement;
      const button = back.getBoundingClientRect();
      const poster = document.querySelector('[data-slot="detail-poster"]').getBoundingClientRect();
      const focusedColor = getComputedStyle(back).color;
      back.blur();
      const restingColor = getComputedStyle(back).color;
      back.focus();
      return {
        aligned: Math.abs(button.left - poster.left) < 1,
        abovePoster: button.bottom < poster.top,
        immediateFocusColor: focusedColor !== restingColor,
        shellTabsHidden: !document.querySelector('[data-slot="screen-tabs"]'),
      };
    })()`),
  ).toEqual({ aligned: true, abovePoster: true, immediateFocusColor: true, shellTabsHidden: true });
  expect(await view.evaluate("document.querySelector('[data-nav-id=back-to-films]')===null")).toBe(
    true,
  );
  await Bun.write(`${artifacts}/details.png`, await view.screenshot());
  await view.reload();
  await waitFor(view, "document.querySelector('#film-title')!==null");
  expect(await view.evaluate("document.querySelector('h1').textContent")).toBe("Dune: Part Two");
  expect(await view.evaluate("document.documentElement.scrollWidth<=innerWidth")).toBe(true);
  expect(await view.evaluate("document.querySelector('#watch-heading').textContent")).toBe(
    "Where to watch",
  );
  expect(
    await view.evaluate(
      `(()=>{
        const videos=document.querySelector('#videos-heading').closest('section').getBoundingClientRect();
        const watch=document.querySelector('#watch-heading').closest('section').getBoundingClientRect();
        return videos.bottom<watch.top && Math.abs(videos.left-watch.left)<1;
      })()`,
    ),
  ).toBe(true);
  expect(
    await view.evaluate(
      `(()=>{
        const list=document.querySelector('ol[aria-label="Official trailers"]');
        const bounds=list.getBoundingClientRect();
        const a=list.children[0].getBoundingClientRect(),b=list.children[1].getBoundingClientRect();
        return Math.abs(a.width-b.width)<1 && a.left>=bounds.left && b.right<=bounds.right+1 &&
          !list.hasAttribute('data-nav-carousel');
      })()`,
    ),
  ).toBe(true);
  expect(await view.evaluate("document.querySelector('[aria-label=\"Next videos\"]')===null")).toBe(
    true,
  );
  await waitFor(
    view,
    `document.querySelector('#watch-heading').closest('section')
      .querySelector('li[aria-label="HBO Max"]') !== null`,
  );
  expect(
    await view.evaluate(
      `(()=>{
        const watch=document.querySelector('#watch-heading').closest('section');
        const list=watch.querySelector('ul[aria-labelledby="watch-flatrate"]');
        const tile=list.querySelector('li[aria-label="HBO Max"]');
        const rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
        const bounds=tile.getBoundingClientRect();
        return watch.querySelector('#watch-flatrate').textContent==='Streaming' &&
          list.textContent==='' && Math.abs(bounds.width-bounds.height)<1 &&
          Math.abs(bounds.width/rem-6)<0.01 &&
          getComputedStyle(tile).borderTopWidth==='1px';
      })()`,
    ),
  ).toBe(true);
  expect(
    await view.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)"),
  ).toBeCloseTo(width / 120, 3);
  expect(
    await view.evaluate("document.querySelector('header').getBoundingClientRect().width"),
  ).toBeGreaterThan(width * 0.85);
  expect(
    await view.evaluate(
      "(()=>{const p=document.querySelector('img[alt$=\"poster\"]').getBoundingClientRect(),t=document.querySelector('h1').getBoundingClientRect();return p.right<t.left&&Math.abs(p.width/innerWidth-0.15)<0.001&&Math.abs(p.height/p.width-1.5)<0.01})()",
    ),
  ).toBe(true);
  await view.scrollTo("#watch-heading");
  expect(await view.evaluate("document.querySelector('[data-nav-row=watch-region]')")).toBeNull();
  expect(await view.evaluate("document.querySelector('[data-nav-id=watch-source]')")).toBeNull();
  await Bun.write(`${artifacts}/providers.png`, await view.screenshot());
  await view.scrollTo('ol[aria-labelledby="cast-heading"]');
  const cast = "document.querySelector('ol[aria-labelledby=cast-heading]')";
  expect(await view.evaluate(`getComputedStyle(${cast}.parentElement).overflowX`)).toBe("clip");
  await view.evaluate("document.querySelector('[data-nav-row=cast]').focus({preventScroll:true})");
  const vertical = decodeNumber(await view.evaluate("scrollY"));
  const count = decodeNumber(await view.evaluate(`${cast}.children.length-1`));
  expect(count).toBeGreaterThan(1);
  for (let index = 1; index < count; index += 1) await view.press("ArrowRight");
  await waitFor(
    view,
    `(()=>{
      const track=${cast},card=document.activeElement.closest('li');
      const anchor=track.parentElement.getBoundingClientRect().left+
        parseFloat(getComputedStyle(track).paddingLeft);
      return card===track.lastElementChild.previousElementSibling&&
        Math.abs(track.getBoundingClientRect().left+card.offsetLeft-anchor)<=1;
    })()`,
  );
  expect(await view.evaluate("scrollY")).toBe(vertical);
  expect(
    await view.evaluate(
      "(()=>{const r=document.activeElement.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()",
    ),
  ).toBe(true);
  expect(await view.evaluate("document.activeElement.matches(':focus-visible')")).toBe(true);
  await Bun.write(`${artifacts}/cast-end.png`, await view.screenshot());
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await view.scroll(0, -120);
  await waitFor(view, `scrollY<${vertical}`);
  const transform = await view.evaluate(`getComputedStyle(${cast}).transform`);
  const point = decodePoint(
    await view.evaluate(
      `(()=>{const r=${cast}.parentElement.getBoundingClientRect();return {x:r.right-40,y:r.top+80}})()`,
    ),
  );
  await view.cdp("Input.dispatchMouseEvent", {
    type: "mouseWheel",
    x: point.x,
    y: point.y,
    deltaX: 400,
    deltaY: 0,
  });
  await view.evaluate(
    "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
  );
  expect(await view.evaluate(`getComputedStyle(${cast}).transform`)).toBe(transform);
  expect(await view.evaluate(`${cast}.parentElement.scrollLeft`)).toBe(0);
  await view.evaluate("history.back()");
  await waitFor(view, "document.querySelector('#home-heading')!==null");
  expect(await view.evaluate("document.activeElement.dataset.navRow")).toBe("app-tiles");
  await view.scrollTo('[data-nav-id="trending-movie-1368337"]');
  await view.evaluate("document.querySelector('[data-nav-id=trending-movie-1368337]').focus()");
  for (let index = 0; index < 5; index += 1) await view.press("ArrowRight");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("trending-tv-291507");
  await Bun.write(`${artifacts}/home-rail.png`, await view.screenshot());
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#show-title')!==null");
  expect(
    await view.evaluate(`(()=>{
      const card=document.querySelector('[data-nav-row=videos]');
      const videos=document.querySelector('#videos-heading').closest('section').getBoundingClientRect();
      const watch=document.querySelector('#watch-heading').closest('section').getBoundingClientRect();
      return !card.closest('[data-nav-carousel]') && videos.right<watch.left &&
        Math.abs(videos.top-watch.top)<1;
    })()`),
  ).toBe(true);
  await Bun.write(`${artifacts}/show-details.png`, await view.screenshot());
  await view.evaluate("history.back()");
  await waitFor(view, "document.activeElement.dataset.navId==='trending-tv-291507'");
  await Bun.write(
    `${artifacts}/anchored-carousel.json`,
    JSON.stringify({
      width,
      height,
      lastCardAnchored: true,
      horizontalWheelIgnored: true,
      verticalWheelPreserved: true,
      reducedMotion: true,
    }),
  );
}

export async function assertCollections(view: Bun.WebView, artifacts: string) {
  const popularVisible =
    "(()=>{const r=document.querySelector('#popular-heading').closest('section').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()";
  await waitFor(view, "document.querySelector('#popular-panel')!==null");
  await view.resize(1920, 1080);
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  for (const [previousRow, tab] of [
    ["trending", "trailers-tab-popular"],
    ["trailers", "popular-tab-streaming"],
  ]) {
    await waitFor(view, `document.querySelector('[data-nav-row="${previousRow}"]')!==null`);
    await view.evaluate(
      `document.querySelector('[data-nav-row="${previousRow}"]').focus({preventScroll:true})`,
    );
    await view.press("ArrowDown");
    await waitFor(view, `document.activeElement.id==='${tab}'`);
    const section = `document.querySelector('#${tab}').closest('section')`;
    await waitFor(
      view,
      `(()=>{const r=${section}.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()`,
    );
    await view.press("ArrowRight");
    await view.press("Enter");
    await waitFor(view, `document.activeElement.getAttribute('aria-selected')==='true'`);
    await waitFor(
      view,
      `(()=>{const r=${section}.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()`,
    );
  }
  await view.click("#popular-tab-streaming");
  await waitFor(view, "document.querySelector('#popular-panel [data-nav-row=popular]')!==null");
  await waitFor(view, popularVisible);
  const streaming = await view.evaluate("document.querySelector('#popular-panel').textContent");
  await view.click("#popular-tab-rent");
  await waitFor(
    view,
    "document.querySelector('#popular-tab-rent').getAttribute('aria-selected')==='true'",
  );
  await waitFor(view, "document.querySelector('#popular-panel [data-nav-row=popular]')!==null");
  expect(await view.evaluate("document.querySelector('#popular-panel').textContent")).not.toBe(
    streaming,
  );
  await waitFor(view, popularVisible);
  await view.click("#popular-tab-tv");
  await waitFor(view, "document.querySelector('#popular-panel [data-nav-id^=popular-tv-]')!==null");
  await waitFor(view, popularVisible);
  await view.scrollTo('[data-nav-row="popular"]');
  await view.click('[data-nav-row="popular"]');
  await waitFor(view, "document.querySelector('#show-title')!==null");
  expect(await view.evaluate("scrollY")).toBe(0);
  expect(await view.evaluate("document.body.textContent.includes('Series cast')")).toBe(true);
  await Bun.write(`${artifacts}/tv-details.png`, await view.screenshot());
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("detail-back");
  await view.press("Enter");
  await waitFor(
    view,
    "document.querySelector('#popular-tab-tv')?.getAttribute('aria-selected')==='true'",
  );
  await waitFor(view, "document.activeElement.dataset.navId==='popular-tv-84773'");
  await view.scrollTo("#trailers-tab-tv");
  await view.click("#trailers-tab-tv");
  await waitFor(
    view,
    "document.querySelector('#trailers-panel').textContent.includes('The Simpsons')",
  );
  expect(
    await view.evaluate(
      "document.querySelector('#trailers-panel a').href.startsWith('https://www.youtube.com/watch?v=')",
    ),
  ).toBe(true);
  expect(await view.evaluate("document.querySelector('#trailers-panel a').target")).toBe("_blank");
  await Bun.write(`${artifacts}/trailer-categories.png`, await view.screenshot());
  await view.evaluate(
    "(()=>{history.pushState(null,'','?route=%2Fmovies%2F1003596');dispatchEvent(new PopStateEvent('popstate'))})()",
  );
  await waitFor(view, "document.querySelector('#film-title')!==null");
  expect(
    await view.evaluate(
      "document.body.textContent.includes('Post Production')&&document.body.textContent.includes('No user score yet')",
    ),
  ).toBe(true);
  expect(
    await view.evaluate(
      "document.querySelector('#watch-heading').closest('section').querySelector('p').textContent",
    ),
  ).toBe("No watch options listed for this region.");
  expect(await view.evaluate("document.querySelector('[data-nav-id=watch-source]')===null")).toBe(
    true,
  );
  await Bun.write(`${artifacts}/upcoming.png`, await view.screenshot());
  await view.evaluate(
    "(()=>{history.pushState(null,'','?route=%2Fmovies%2Fbad');dispatchEvent(new PopStateEvent('popstate'))})()",
  );
  await waitFor(view, "document.querySelector('h1')?.textContent==='Invalid movie link'");
  expect(
    await view.evaluate("document.querySelector('[data-nav-id=retry-movie-details]')===null"),
  ).toBe(true);
  await view.scrollTo('[data-nav-id="detail-back"]');
  await view.click('[data-nav-id="detail-back"]');
  await waitFor(view, "document.querySelector('#home-heading')!==null");
}
