import { expect } from "bun:test";
import { z } from "zod";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Media condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}

export async function assertDetails(input: {
  view: Bun.WebView;
  artifacts: string;
  width: number;
  height: number;
}) {
  const { view, artifacts, width, height } = input;
  await view.resize(width, height);
  await waitFor(view, "document.querySelector('#featured-title')!==null");
  await view.press("ArrowDown");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("featured-details");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#film-title')!==null");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("overview");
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
      "(()=>{const v=document.querySelector('#videos-heading').closest('section').getBoundingClientRect(),w=document.querySelector('#watch-heading').closest('section').getBoundingClientRect();return Math.abs(v.top-w.top)<1&&v.right<w.left})()",
    ),
  ).toBe(width >= 1024);
  expect(
    await view.evaluate(
      "(()=>{const l=document.querySelector('#official-trailers'),a=l.children[0].getBoundingClientRect(),b=l.children[1].getBoundingClientRect(),r=l.getBoundingClientRect();return Math.abs(a.width-b.width)<1&&a.left>=r.left&&b.right<=r.right+1&&l.scrollWidth<=l.clientWidth+1})()",
    ),
  ).toBe(true);
  expect(await view.evaluate("document.querySelector('[aria-label=\"Next videos\"]')===null")).toBe(
    true,
  );
  expect(
    await view.evaluate(
      "parseFloat(getComputedStyle(document.querySelector('[aria-labelledby=watch-flatrate] span')).fontSize)>=16",
    ),
  ).toBe(true);
  if (width >= 640) {
    expect(
      await view.evaluate(
        "Array.from(document.querySelectorAll('ul[aria-labelledby^=watch-]')).every(list=>new Set(Array.from(list.children).map(item=>Math.round(item.getBoundingClientRect().left))).size===3&&getComputedStyle(list).gridAutoFlow==='row')",
      ),
    ).toBe(true);
  }
  if (width >= 2560) {
    expect(
      await view.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)"),
    ).toBe(width / 128);
    expect(
      await view.evaluate("document.querySelector('header').getBoundingClientRect().width"),
    ).toBeGreaterThan(width * 0.85);
    expect(
      await view.evaluate(
        "(()=>{const p=document.querySelector('img[alt$=\"poster\"]').getBoundingClientRect(),t=document.querySelector('h1').getBoundingClientRect();return p.right<t.left&&p.width>=360&&Math.abs(p.height/p.width-1.5)<0.01})()",
      ),
    ).toBe(true);
  }
  await view.scrollTo("#watch-heading");
  expect(
    await view.evaluate(
      "document.querySelector('[aria-labelledby=watch-flatrate]').textContent.includes('HBO Max')",
    ),
  ).toBe(true);
  expect(await view.evaluate("document.querySelector('[data-nav-row=watch-region]')")).toBeNull();
  expect(await view.evaluate("document.querySelector('[data-nav-id=watch-source]')")).toBeNull();
  await Bun.write(`${artifacts}/providers.png`, await view.screenshot());
  await view.scrollTo('ol[aria-labelledby="cast-heading"]');
  expect(
    await view.evaluate(
      "getComputedStyle(document.querySelector('ol[aria-labelledby=cast-heading]')).scrollSnapType",
    ),
  ).toBe("x mandatory");
  expect(
    await view.evaluate(
      "getComputedStyle(document.querySelector('ol[aria-labelledby=cast-heading] > li')).scrollSnapAlign",
    ),
  ).toBe("start");
  expect(
    await view.evaluate(
      "(()=>{const l=document.querySelector('ol[aria-labelledby=cast-heading]');return l.scrollWidth>l.clientWidth&&getComputedStyle(l).overflowX==='auto'})()",
    ),
  ).toBe(true);
  await view.evaluate("document.querySelector('[data-nav-row=cast]').focus({preventScroll:true})");
  const vertical = z.number().parse(await view.evaluate("scrollY"));
  for (let index = 0; index < 9; index += 1) await view.press("ArrowRight");
  await waitFor(
    view,
    "(()=>{const l=document.querySelector('ol[aria-labelledby=cast-heading]');return l.scrollLeft>0&&l.scrollLeft>=l.scrollWidth-l.clientWidth-2})()",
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
  expect(await view.evaluate("getComputedStyle(document.documentElement).scrollBehavior")).toBe(
    "auto",
  );
  await view.evaluate(
    "document.querySelector('ol[aria-labelledby=cast-heading]').scrollTo({left:0,behavior:'instant'})",
  );
  const point = z
    .object({ x: z.number(), y: z.number() })
    .parse(
      await view.evaluate(
        "(()=>{const r=document.querySelector('ol[aria-labelledby=cast-heading]').getBoundingClientRect();return {x:r.right-40,y:r.top+80}})()",
      ),
    );
  await view.cdp("Input.dispatchMouseEvent", {
    type: "mouseWheel",
    x: point.x,
    y: point.y,
    deltaX: 400,
    deltaY: 0,
  });
  await waitFor(view, "document.querySelector('ol[aria-labelledby=cast-heading]').scrollLeft>0");
  expect(await view.evaluate("scrollY")).toBe(vertical);
  await waitFor(
    view,
    "(()=>{const l=document.querySelector('ol[aria-labelledby=cast-heading]');return Array.from(l.children).some(item=>Math.abs(l.scrollLeft-(item.offsetLeft-l.firstElementChild.offsetLeft))<2)||Math.abs(l.scrollLeft-(l.scrollWidth-l.clientWidth))<2})()",
  );
  await view.evaluate(
    "document.querySelector('ol[aria-labelledby=cast-heading]').scrollTo({left:0,behavior:'instant'})",
  );
  await view.cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  await Bun.write(
    `${artifacts}/touch-before.json`,
    JSON.stringify(
      await view.evaluate(
        "(()=>{const l=document.querySelector('ol[aria-labelledby=cast-heading]'),r=l.getBoundingClientRect();return {left:l.scrollLeft,y:scrollY,top:r.top,right:r.right,bottom:r.bottom}})()",
      ),
    ),
  );
  await view.cdp("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: point.x, y: point.y }],
  });
  for (let step = 1; step <= 6; step += 1) {
    await view.cdp("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: point.x - step * 40, y: point.y }],
    });
    await view.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))");
  }
  await view.cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await Bun.write(
    `${artifacts}/touch-after.json`,
    JSON.stringify(
      await view.evaluate(
        "(()=>{const l=document.querySelector('ol[aria-labelledby=cast-heading]'),r=l.getBoundingClientRect();return {left:l.scrollLeft,y:scrollY,top:r.top,right:r.right,bottom:r.bottom}})()",
      ),
    ),
  );
  await waitFor(view, "document.querySelector('ol[aria-labelledby=cast-heading]').scrollLeft>0");
  await view.cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
  expect(await view.evaluate("scrollY")).toBe(vertical);
  await view.cdp("Input.dispatchMouseEvent", {
    type: "mouseWheel",
    x: point.x,
    y: point.y,
    deltaX: 0,
    deltaY: -120,
  });
  await waitFor(view, `scrollY<${vertical}`);
  await view.evaluate("history.back()");
  await waitFor(view, "document.querySelector('#featured-title')!==null");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("overview");
  await view.scrollTo('[data-nav-id="trending-movie-1368337"]');
  await view.evaluate("document.querySelector('[data-nav-id=trending-movie-1368337]').focus()");
  for (let index = 0; index < 5; index += 1) await view.press("ArrowRight");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("trending-tv-291507");
  await Bun.write(`${artifacts}/home-rail.png`, await view.screenshot());
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#show-title')!==null");
  await view.evaluate("history.back()");
  await waitFor(view, "document.activeElement.dataset.navId==='trending-tv-291507'");
  await Bun.write(
    `${artifacts}/native-scroll.json`,
    JSON.stringify({
      width,
      height,
      cssSnap: true,
      directionalOffscreenFocus: true,
      wheelHorizontal: true,
      touchHorizontal: true,
      verticalWheelPreserved: true,
      reducedMotion: true,
    }),
  );
}

export async function assertCollections(view: Bun.WebView, artifacts: string) {
  const popularVisible =
    "(()=>{const r=document.querySelector('#popular-heading').closest('section').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()";
  await waitFor(view, "document.querySelector('#popular-panel')!==null");
  await view.resize(1280, 800);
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
  await waitFor(view, "document.querySelector('#popular-panel').textContent.includes('TV series')");
  await waitFor(view, popularVisible);
  await view.scrollTo('[data-nav-row="popular"]');
  await view.click('[data-nav-row="popular"]');
  await waitFor(view, "document.querySelector('#show-title')!==null");
  expect(await view.evaluate("scrollY")).toBe(0);
  expect(await view.evaluate("document.body.textContent.includes('Series cast')")).toBe(true);
  await Bun.write(`${artifacts}/tv-details.png`, await view.screenshot());
  await view.evaluate("history.back()");
  await waitFor(
    view,
    "document.querySelector('#popular-tab-tv')?.getAttribute('aria-selected')==='true'",
  );
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("popular-tv-84773");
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
      "document.querySelector('#watch-heading').closest('section').querySelector('h3').textContent",
    ),
  ).toBe("No watch options yet");
  expect(await view.evaluate("document.querySelector('[data-nav-id=watch-source]')===null")).toBe(
    true,
  );
  await Bun.write(`${artifacts}/upcoming.png`, await view.screenshot());
  await view.evaluate(
    "(()=>{history.pushState(null,'','?route=%2Fmovies%2Fbad');dispatchEvent(new PopStateEvent('popstate'))})()",
  );
  await waitFor(view, "document.querySelector('h1')?.textContent==='Unable to load movie details'");
  await view.scrollTo('[data-nav-id="overview"]');
  await view.click('[data-nav-id="overview"]');
  await waitFor(view, "document.querySelector('#featured-title')!==null");
}
