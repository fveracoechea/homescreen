import { expect } from "bun:test";
import { Schema } from "effect";

const decodePoint = Schema.decodeUnknownSync(Schema.Struct({ x: Schema.Finite, y: Schema.Finite }));
const decodeRequest = Schema.decodeUnknownSync(
  Schema.Struct({ data: Schema.Struct({ request: Schema.Struct({ url: Schema.String }) }) }),
);
const decodeNavigationProbe = Schema.decodeUnknownSync(
  Schema.Struct({ commits: Schema.Finite, rectangles: Schema.Finite }),
);

const key = "homescreen.launcher.favorites";
const active = "document.activeElement?.getAttribute('data-nav-id')";
const punctuation = 'configured.[a]"#b:c\\d';
const wallpaperElement = `document.querySelector('[data-slot="home-wallpaper"]')`;
const wallpaper = `getComputedStyle(${wallpaperElement}).backgroundImage`;

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Navigation condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}

async function focused(view: Bun.WebView, id: string) {
  try {
    await waitFor(view, `${active}===${JSON.stringify(id)}`);
  } catch (error) {
    const location = await view.evaluate("location.href");
    const target = await view.evaluate(active);
    throw new Error(`Expected focus on ${id}, got ${String(target)} at ${String(location)}`, {
      cause: error,
    });
  }
  expect(await view.evaluate(active)).toBe(id);
}

async function focusVisible(view: Bun.WebView) {
  await waitFor(
    view,
    "(()=>{const r=document.activeElement.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()",
  );
}

export async function assertRemoteHome(view: Bun.WebView) {
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.PalmSystem = {};
      window.PalmServiceBridge = class {
        call(uri, payload) {
          const method = uri.slice(uri.lastIndexOf('/') + 1);
          const reply = { returnValue: true, apiVersion: 3 };
          if (method === 'getInfo') Object.assign(reply, { root: true, permitted: true });
          if (method === 'listApps') Object.assign(reply, {
            subscribed: true,
            apps: [
              { id: 'youtube.leanback.v4', title: 'YouTube', visible: true, systemApp: false },
              { id: 'netflix', title: 'Netflix', visible: true, systemApp: false },
            ],
          });
          if (method === 'listLaunchPoints') Object.assign(reply, { subscribed: true, launchPoints: [] });
          if (method === 'launch') window.openedApp = JSON.parse(payload);
          this.onservicecallback(JSON.stringify(reply));
        }
        cancel() {}
      };
    `,
  });
  await view.cdp("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await view.reload();
  const homeUrl = await view.evaluate("location.href");
  const firstApp = JSON.stringify(["youtube.leanback.v4", "preview"]);
  await focused(view, firstApp);
  await view.evaluate("document.querySelector('[data-nav-id=settings]').click()");
  await focused(view, "settings-pinned-apps");
  expect(await view.evaluate(`document.querySelector('main').getAnimations().length`)).toBe(0);
  await view.evaluate("document.dispatchEvent(new Event('webOSRelaunch'))");
  await focused(view, firstApp);
  await view.evaluate(`(() => {
    window.shell = document.querySelector('#app');
    window.homeKey = () => document.dispatchEvent(new Event('webOSRelaunch'));
    window.remoteKey = keyCode => !document.activeElement.dispatchEvent(
      new KeyboardEvent('keydown', { keyCode, bubbles:true, cancelable:true })
    );
    const detail = document.createElement('a');
    detail.href = '?route=%2Fmovies%2F693134';
    document.body.append(detail);
    detail.click();
    detail.remove();
  })()`);
  await focused(view, "detail-back");
  await view.evaluate(`(() => {
    Object.defineProperty(document, 'hidden', { configurable:true, value:true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable:true, value:false });
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  await focused(view, "detail-back");
  expect(await view.evaluate("new URL(location.href).searchParams.get('route')")).toBe(
    "/movies/693134",
  );
  expect(await view.evaluate("window.remoteKey(461)")).toBe(true);
  await focused(view, firstApp);

  await view.evaluate("history.forward()");
  await focused(view, "detail-back");
  const entryCount = await view.evaluate("history.length");
  await view.evaluate("(window.homeKey(), window.homeKey())");
  await focused(view, firstApp);
  expect(await view.evaluate("location.href")).toBe(homeUrl);
  expect(await view.evaluate("history.length")).toBe(entryCount);
  await view.press("ArrowRight");
  await focused(view, JSON.stringify(["netflix", "preview"]));
  expect(await view.evaluate("window.remoteKey(461)")).toBe(true);
  await focused(view, JSON.stringify(["netflix", "preview"]));
  await view.evaluate("window.homeKey()");
  await focused(view, firstApp);
  expect(await view.evaluate("history.length")).toBe(entryCount);
  expect(await view.evaluate("location.href")).toBe(homeUrl);
  expect(await view.evaluate("window.shell === document.querySelector('#app')")).toBe(true);
  expect(
    await view.evaluate("[403, 447, 448, 449, 457].every(code => !window.remoteKey(code))"),
  ).toBe(true);
  await view.press("Enter");
  await waitFor(view, "window.openedApp");
  expect(await view.evaluate("window.openedApp")).toEqual({ id: "youtube.leanback.v4" });
}

export async function assertDefaultHomeSettings(view: Bun.WebView) {
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.PalmSystem = {};
      window.homeChooserReply = { returnValue: true, apiVersion: 3, root: true,
        permitted: true, isSelectedHome: false };
      window.launchAttempts = 0;
      window.WebOSServiceBridge = class {
        call(uri, payload) {
          if (uri === 'luna://org.webosbrew.homechooser.service/getInfo' && payload === '{}')
            this.onservicecallback(JSON.stringify(window.homeChooserReply));
          if (uri === 'luna://com.webos.applicationManager/launch') {
            window.openedApp = JSON.parse(payload);
            window.launchAttempts++;
            window.replyToLaunch = this.onservicecallback;
          }
        }
        cancel() {}
      };
    `,
  });
  await view.reload();
  const panel = "document.querySelector('[aria-labelledby=default-home-heading]')";
  await waitFor(view, `${panel}?.textContent.includes('Not selected')`);
  expect(await view.evaluate(`${panel}.textContent`)).toContain("API level 3");
  expect(await view.evaluate(`${panel}.textContent`)).toContain("Root service available");
  expect(await view.evaluate(`${panel}.textContent`)).toContain("Permission granted");

  await focused(view, "settings-tv");
  await view.press("ArrowRight");
  await focused(view, "open-home-chooser");
  await view.press("Enter");
  await waitFor(view, "window.openedApp");
  await focused(view, "open-home-chooser");
  await view.press("Enter");
  expect(await view.evaluate("window.launchAttempts")).toBe(1);
  await view.evaluate("window.replyToLaunch(JSON.stringify({ returnValue: false }))");
  await waitFor(view, `${panel}.textContent.includes('Could not open Home Chooser')`);
  await focused(view, "open-home-chooser");
  await view.press("Enter");
  await waitFor(view, "window.launchAttempts === 2");
  await view.evaluate("window.replyToLaunch(JSON.stringify({ returnValue: true }))");
  expect(await view.evaluate("window.openedApp")).toEqual({ id: "org.webosbrew.homechooser" });

  await view.evaluate(`(() => {
    window.returnToSettings = reply => {
      window.homeChooserReply = reply;
      Object.defineProperty(document, 'hidden', { configurable:true, value:true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable:true, value:false });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  })()`);
  await view.evaluate(
    "window.returnToSettings({ ...window.homeChooserReply, isSelectedHome:true })",
  );
  await waitFor(view, `${panel}.textContent.includes('Selected as Default Home')`);
  await view.evaluate(
    "window.returnToSettings({ ...window.homeChooserReply, root:false, permitted:false })",
  );
  await waitFor(view, `${panel}.textContent.includes('Root service unavailable')`);
  expect(await view.evaluate(`${panel}.textContent`)).toContain("Permission missing");
  await view.evaluate("window.returnToSettings({ returnValue: true, apiVersion: 0 })");
  await waitFor(view, `${panel}.textContent.includes('Update Home Chooser')`);
  await view.evaluate("window.returnToSettings({ returnValue:false, errorCode:'ServiceUnknown' })");
  await waitFor(view, `${panel}.textContent.includes('Home Chooser is missing')`);
  await view.evaluate("window.returnToSettings({ returnValue:false, errorCode:'forbidden' })");
  await waitFor(view, `${panel}.textContent.includes('Could not read Home Chooser status')`);
  expect(await view.evaluate("new URL(location.href).searchParams.get('route')")).toBe(
    "/settings/tv",
  );
}

export async function assertNativeSettings(view: Bun.WebView) {
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.PalmSystem = {};
      window.allSettingsInstalled = true;
      window.settingsLaunch = { returnValue: true };
      window.settingsRequests = [];
      window.checkedSettings = false;
      window.WebOSServiceBridge = class {
        call(uri, payload) {
          const { appId, id } = JSON.parse(payload);
          if (uri.endsWith('/getAppLoadStatus') && appId === 'com.palm.app.settings') {
            window.checkedSettings = true;
            this.onservicecallback(JSON.stringify({ returnValue: true, exist: window.allSettingsInstalled }));
          } else if (uri.endsWith('/launch') && id === 'com.palm.app.settings') {
            window.settingsRequests.push(JSON.parse(payload));
            this.onservicecallback(JSON.stringify(window.settingsLaunch));
          } else {
            this.onservicecallback('{"returnValue":false}');
          }
        }
        cancel() {}
      };
    `,
  });
  await view.cdp("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await view.reload();
  const open = "document.querySelector('[data-nav-id=open-all-settings]')";
  await waitFor(view, open);
  expect(await view.evaluate(`${open}.textContent`)).toBe("Open LG All Settings");
  expect(await view.evaluate("window.settingsRequests")).toEqual([]);
  await focused(view, "settings-tv");
  await view.press("ArrowRight");
  await focused(view, "open-home-chooser");
  await view.press("ArrowDown");
  await focused(view, "open-all-settings");
  await view.press("Enter");
  await waitFor(view, "window.settingsRequests.length === 1");
  expect(await view.evaluate("window.settingsRequests")).toEqual([{ id: "com.palm.app.settings" }]);
  await view.evaluate(`(() => {
    const setHidden = hidden => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    setHidden(true);
    document.activeElement.blur();
    setHidden(false);
  })()`);
  await focused(view, "open-all-settings");

  await view.evaluate("window.settingsLaunch = { returnValue: false, errorCode: -103 }");
  await view.press("Enter");
  const settings = "document.querySelector('[aria-labelledby=tv-settings-heading]')";
  await waitFor(view, `${settings}.textContent.includes('Could not open LG All Settings')`);
  expect(await view.evaluate(`${settings}.querySelector('output').textContent`)).toContain(
    "Hold Settings on your LG remote.",
  );
  await focused(view, "open-all-settings");
  expect(await view.evaluate("new URL(location.href).searchParams.get('route')")).toBe(
    "/settings/tv",
  );
  expect(await view.evaluate("navigator.onLine")).toBe(false);

  await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.allSettingsInstalled = false;",
  });
  await view.reload();
  await waitFor(view, "window.checkedSettings");
  await waitFor(view, `${settings} && !${settings}.textContent.includes('Checking')`);
  expect(await view.evaluate(`!!${open}`)).toBe(false);
  expect(await view.evaluate("window.settingsRequests")).toEqual([]);
  expect(await view.evaluate(`${settings}.textContent`)).toContain(
    "Hold Settings on your LG remote",
  );
}

export async function assertDetailPrefetch(view: Bun.WebView) {
  const film = "[data-nav-id=trending-movie-693134]";
  const show = "[data-nav-id=trending-tv-291507]";
  await view.resize(1920, 1600);
  await waitFor(view, `document.querySelector('${film} img[data-media-state=ready]')`);
  await waitFor(view, `document.querySelector('${show} img[data-media-state=ready]')`);
  const home = await view.evaluate("location.href");
  await view.evaluate(`(() => {
    const startViewTransition = document.startViewTransition.bind(document);
    window.detailTransitionStarts = 0;
    window.detailTransitions = [];
    window.detailReturns = [];
    window.detailBodyReveals = 0;
    document.addEventListener('animationstart', (event) => {
      if (event.animationName === 'content-reveal' && event.target.querySelector?.('#about-heading'))
        window.detailBodyReveals++;
    });
    document.startViewTransition = (update) => {
      if (typeof update === 'function') window.detailTransitionStarts++;
      const transition = startViewTransition(update);
      transition.ready.then(() => {
        const parts = document.getAnimations().map(animation => animation.effect?.pseudoElement ?? '');
        const shared = [...new Set(parts.filter(part =>
          /^::view-transition-(old|new)\\(detail-(poster|title)\\)$/.test(part)
        ))].sort();
        if (update.types?.includes('detail-return')) {
          window.detailReturns.push(shared);
        } else if (typeof update === 'function') {
          window.detailTransitions.push(shared);
        } else {
          window.revealedDetailContent = document.getAnimations().some(animation =>
            animation.animationName === 'content-reveal'
          );
        }
      });
      window.detailTransitionFinished = transition.finished;
      return transition;
    };
    const fetchMedia = window.fetch;
    const retry = new Promise(resolve => { window.releaseFilm = resolve; });
    window.detailRequests = { films: 0, shows: 0 };
    window.fetch = async (input, init) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname;
      if (path === '/media/rpc' && request.method === 'POST') {
        const { tag, payload } = await request.clone().json();
        if (tag === 'Film' && payload.id === '693134' && payload.region === 'US') {
          window.detailRequests.films++;
          if (window.detailRequests.films === 1) return new Response(null, { status: 503 });
          await retry;
        }
        if (tag === 'Show' && payload.id === 291507 && payload.region === 'US')
          window.detailRequests.shows++;
      }
      return fetchMedia(request);
    };
  })()`);

  await view.evaluate(
    `document.querySelector(${JSON.stringify(film)}).focus({preventScroll:true})`,
  );
  await waitFor(view, "window.detailRequests.films === 1");
  const filmScroll = await view.evaluate("scrollY");
  expect(await view.evaluate("location.href")).toBe(home);
  expect(await view.evaluate("!!document.querySelector('#home-heading')")).toBe(true);
  await view.evaluate(`document.querySelector(${JSON.stringify(film)}).click()`);
  await waitFor(view, "document.querySelector('[aria-label=\"Loading movie details\"]')");
  expect(await view.evaluate("document.querySelector('#detail-loading').textContent")).toBe(
    "Dune: Part Two",
  );
  await waitFor(view, "window.detailTransitions.length === 1");
  await focused(view, "detail-back");
  await waitFor(view, "window.detailRequests.films === 2");
  await view.evaluate("window.detailTransitionFinished");
  await view.evaluate("window.releaseFilm()");
  await waitFor(view, "document.querySelector('#film-title')");
  await waitFor(view, "window.revealedDetailContent");
  await view.evaluate("window.detailTransitionFinished");
  await view.evaluate("document.querySelector('[data-nav-id=detail-back]').click()");
  await focused(view, "trending-movie-693134");
  await waitFor(view, "window.detailReturns.length === 1");
  await view.evaluate("window.detailTransitionFinished");
  expect(await view.evaluate("location.href")).toBe(home);
  await waitFor(view, `scrollY === ${String(filmScroll)}`);

  await view.evaluate(`document.querySelector(${JSON.stringify(show)}).focus()`);
  await waitFor(view, "window.detailRequests.shows === 1");
  expect(await view.evaluate("location.href")).toBe(home);
  await view.evaluate(`document.querySelector(${JSON.stringify(show)}).click()`);
  await waitFor(view, "document.querySelector('h1')?.textContent === 'The Body'");
  await waitFor(view, "window.detailTransitions.length === 2");
  await waitFor(view, "window.detailBodyReveals === 1");
  const sharedParts = [
    "::view-transition-new(detail-poster)",
    "::view-transition-new(detail-title)",
    "::view-transition-old(detail-poster)",
    "::view-transition-old(detail-title)",
  ];
  expect(await view.evaluate("window.detailTransitions")).toEqual([sharedParts, sharedParts]);
  expect(await view.evaluate("window.detailRequests")).toEqual({ films: 2, shows: 1 });
  await view.evaluate("window.detailTransitionFinished");
  await view.evaluate("history.back()");
  await focused(view, "trending-tv-291507");
  await waitFor(view, "window.detailReturns.length === 2");
  expect(await view.evaluate("window.detailReturns")).toEqual([sharedParts, sharedParts]);
  await view.evaluate("window.detailTransitionFinished");
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#show-title')");
  expect(await view.evaluate("window.detailTransitionStarts")).toBe(2);
  await view.evaluate("history.back()");
  await focused(view, "trending-tv-291507");
  expect(await view.evaluate("window.detailReturns.length")).toBe(2);
}

interface WallpaperScenarioInput {
  view: Bun.WebView;
  artifacts: string;
}

interface WallpaperLoadingInput extends WallpaperScenarioInput {
  release: () => void;
}

export async function assertWallpaperLoading(input: WallpaperLoadingInput) {
  const { view, release, artifacts } = input;
  const favorite = "document.querySelector('[aria-label=\"Preview YouTube\"]')";
  const shelfTop =
    "document.querySelector('[aria-label=\"Your Apps\"]').getBoundingClientRect().top + scrollY";
  await waitFor(view, `document.activeElement === ${favorite}`);
  const top = await view.evaluate(shelfTop);
  expect(await view.evaluate(wallpaper)).toMatch(/^url\("data:image\//);
  expect(await view.evaluate("!!document.querySelector('[data-slot=\"home-clock\"]')")).toBe(true);
  await view.press("ArrowRight");
  expect(await view.evaluate(`document.activeElement !== ${favorite}`)).toBe(true);
  await view.press("ArrowLeft");
  await view.press("Enter");
  await waitFor(view, `${favorite}.getAttribute('aria-busy')==='false'`);
  await Bun.write(`${artifacts}/wallpaper-preview.png`, await view.screenshot());

  release();
  await waitFor(view, `${wallpaperElement}?.hasAttribute('data-photo')`);
  expect(await view.evaluate(wallpaper)).toMatch(/\/wallpapers\/[a-f0-9]{16}\.webp/);
  expect(await view.evaluate(`document.activeElement === ${favorite}`)).toBe(true);
  expect(await view.evaluate(shelfTop)).toBe(top);
}

export async function assertWallpaperRotation(input: WallpaperScenarioInput) {
  const { view, artifacts } = input;
  await view.resize(1920, 1080);
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
  });
  await waitFor(view, `${wallpaperElement}?.hasAttribute('data-photo')`);
  await waitFor(view, `!${wallpaperElement}?.hasAttribute('data-entering')`);
  const changed = await view.evaluate(`new Promise((resolve, reject) => {
    const original = ${wallpaperElement};
    const initialImage = ${wallpaper};
    const timeout = setTimeout(() => reject(new Error('Home wallpaper did not change')), 10000);
    function check() {
      const next = ${wallpaperElement};
      if (next === original) return requestAnimationFrame(check);
      clearTimeout(timeout);
      const incoming = next;
      const outgoing = original;
      const [fade] = incoming.getAnimations();
      fade.pause();
      fade.currentTime = 400;
      const opacity = Number(getComputedStyle(incoming).opacity);
      resolve({
        differentImage: ${wallpaper} !== initialImage,
        fadingIn: opacity > 0 && opacity < 1,
        previousVisible: original.isConnected && getComputedStyle(outgoing).opacity === '1',
        focus: document.activeElement.getAttribute('aria-label'),
      });
    }
    check();
  })`);
  expect(changed).toEqual({
    differentImage: true,
    fadingIn: true,
    previousVisible: true,
    focus: "Preview YouTube",
  });
  await Bun.write(`${artifacts}/wallpaper-fade.png`, await view.screenshot());
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  expect(
    await view.evaluate(
      `parseFloat(getComputedStyle(${wallpaperElement}).animationDuration) < 0.001`,
    ),
  ).toBe(true);
  await view.evaluate(`${wallpaperElement}.getAnimations()[0]?.finish()`);
  await waitFor(
    view,
    "document.querySelector('[data-slot=\"home-wallpapers\"]').children.length === 1",
  );
}

export async function assertCarouselSnapping(view: Bun.WebView, artifacts: string) {
  await waitFor(view, "document.querySelector('[data-nav-id=trending-movie-1368337]')!==null");
  for (const width of [1920, 2560, 3840]) {
    await view.resize(width, (width * 9) / 16);
    await waitFor(view, `innerWidth===${width}`);
    for (const label of ["Trending titles", "Your Apps"]) {
      const selector = `ol[aria-label=${JSON.stringify(label)}]`;
      const rail = `document.querySelector(${JSON.stringify(selector)})`;
      await view.evaluate(`(()=>{
        const rail=${rail};
        rail.querySelector('[data-nav-id]').focus({preventScroll:true});
      })()`);
      for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft"]) {
        await view.press(key);
        await waitFor(
          view,
          `(()=>{
            const rail=${rail};
            const card=document.activeElement.closest('li');
            if(card?.parentElement!==rail) return false;
            const start=rail.parentElement.getBoundingClientRect().left;
            return Math.abs(rail.getBoundingClientRect().left+card.offsetLeft-start-
              parseFloat(getComputedStyle(rail).paddingLeft))<=1;
          })()`,
        );
        await focusVisible(view);
        expect(
          await view.evaluate(`(()=>{
            const rail=${rail},window=rail.parentElement,box=window.getBoundingClientRect();
            const card=document.activeElement.closest('li');
            const previous=card.previousElementSibling.getBoundingClientRect();
            const next=card.nextElementSibling.getBoundingClientRect();
            return previous.left<box.left && previous.right>box.left &&
              next.left<box.right && getComputedStyle(window).overflowX==='clip' &&
              rail.scrollLeft===0 && document.documentElement.scrollWidth<=innerWidth;
          })()`),
        ).toBe(true);
      }
      if (width === 2560 && label === "Trending titles") {
        await waitFor(view, `${rail}.getAnimations().length===0`);
        expect(
          await view.evaluate(`new Promise((resolve,reject)=>{
            const rail=${rail},controls=rail.querySelectorAll('[data-nav-id]');
            const anchor=rail.parentElement.getBoundingClientRect().left+
              parseFloat(getComputedStyle(rail).paddingLeft);
            const step=(repeat)=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{
              key:'ArrowRight',repeat,bubbles:true,cancelable:true
            }));
            controls[0].focus({preventScroll:true});
            getComputedStyle(rail).transform;
            step(false);
            const deadline=performance.now()+250;
            function interrupt(){
              if(!rail.getAnimations().length){
                if(performance.now()>deadline) return reject(new Error('Carousel did not begin sliding'));
                return requestAnimationFrame(interrupt);
              }
              step(true);
              const card=document.activeElement.closest('li');
              resolve(document.activeElement===controls[2] &&
                Math.abs(rail.getBoundingClientRect().left+card.offsetLeft-anchor)<=1 &&
                rail.getAnimations().length===0);
            }
            interrupt();
          })`),
        ).toBe(true);
        const point = decodePoint(
          await view.evaluate(`(()=>{
            const rect=${rail}.parentElement.getBoundingClientRect();
            return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
          })()`),
        );
        const id = await view.evaluate(active);
        const before = await view.evaluate(`getComputedStyle(${rail}).transform`);
        await view.cdp("Input.dispatchMouseEvent", {
          type: "mouseWheel",
          ...point,
          deltaX: 250,
          deltaY: 0,
        });
        await view.evaluate(
          "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
        );
        expect(await view.evaluate(`getComputedStyle(${rail}).transform`)).toBe(before);
        expect(await view.evaluate(`${rail}.parentElement.scrollLeft`)).toBe(0);
        expect(await view.evaluate(active)).toBe(id);
      }
      if (width === 1920 && label === "Your Apps") {
        const tile = `${selector} > li:nth-child(3) button`;
        await view.click(tile);
        await waitFor(
          view,
          `document.activeElement.matches(${JSON.stringify(`${tile}[aria-busy="false"]`)})`,
        );
      }
    }
    await Bun.write(`${artifacts}/carousel-${width}.png`, await view.screenshot());
  }
}

export async function assertScrolling(view: Bun.WebView, artifacts: string) {
  await waitFor(view, "document.querySelector('[data-nav-id=trending-tv-213375]')!==null");
  await view.evaluate("document.querySelector('#trailers-panel').scrollIntoView()");
  await waitFor(view, "document.querySelector('[data-nav-row=trailers]')!==null");
  for (const motion of ["no-preference", "reduce"]) {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: motion }],
    });
    const instant = motion === "reduce";
    const scale = instant ? 1 : 1.04;
    const travel = await view.evaluate(`new Promise((resolve, reject) => {
      const rail = document.querySelector('ol[aria-label="Trending titles"]');
      document.querySelector('[data-nav-id=trending-tv-213375]').focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
      const target = rail.querySelector('[data-nav-id=trending-tv-291507]').closest('li');
      const section = rail.closest('section');
      const anchor = rail.parentElement.getBoundingClientRect().left +
        parseFloat(getComputedStyle(rail).paddingLeft);
      const railDistance = () => rail.getBoundingClientRect().left + target.offsetLeft - anchor;
      railDistance();
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowRight', bubbles: true, cancelable: true,
      }));
      const immediate = {
        page: scrollY > 0,
        rail: Math.abs(railDistance()) <= 1,
        focus: document.activeElement.dataset.navId,
        railSliding: rail.getAnimations().some(animation => animation.transitionProperty === 'transform'),
      };
      const deadline = performance.now() + 2500;
      function sample() {
        const { top, bottom } = section.getBoundingClientRect();
        const distance = railDistance();
        const transform = getComputedStyle(target).transform;
        const scale = transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a;
        if (scrollY > 0 && top >= -1 && bottom <= innerHeight + 1 &&
            Math.abs(distance) <= 1 && Math.abs(scale - ${scale}) < 0.005)
          return resolve(immediate);
        if (performance.now() > deadline)
          return reject(new Error('Directional scroll did not reach the expected layout: ' +
            JSON.stringify({ top, bottom, scrollY, distance, scale, immediate })));
        requestAnimationFrame(sample);
      }
      sample();
    })`);
    expect(travel).toEqual({
      page: instant,
      rail: instant,
      focus: "trending-tv-291507",
      railSliding: !instant,
    });
    await focused(view, "trending-tv-291507");
    await focusVisible(view);
    await waitFor(
      view,
      `(()=>{
        const card=document.activeElement.closest('li');
        return getComputedStyle(card).opacity==='1' &&
          getComputedStyle(card.previousElementSibling).opacity==='0.75';
      })()`,
    );
    expect(await view.evaluate("scrollY>0")).toBe(true);
    await Bun.write(`${artifacts}/scroll-${motion}.png`, await view.screenshot());
    await view.evaluate(`(()=>{
      window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
      document.querySelector('[data-nav-id=popular-tab-streaming]').focus({preventScroll:true});
    })()`);
    for (const row of ["trailers", "trailers-tabs", "trending"]) {
      await view.press("ArrowUp");
      await waitFor(
        view,
        `(()=>{
          const focused=document.activeElement;
          const section=focused.closest('section').getBoundingClientRect();
          return focused.dataset.navRow===${JSON.stringify(row)}&&section.top>=0&&section.bottom<=innerHeight;
        })()`,
      );
    }
    await Bun.write(`${artifacts}/section-up-${motion}.png`, await view.screenshot());
    await view.evaluate(
      "document.querySelector('[data-nav-row=popular]').focus({preventScroll:true})",
    );
    await view.press("ArrowDown");
    await focused(view, "back-to-top");
    await focusVisible(view);
    await view.press("Enter");
    await focused(view, "screen-tabs");
    await waitFor(view, "scrollY===0");
    await Bun.write(`${artifacts}/back-to-top-${motion}.png`, await view.screenshot());
  }
}

export async function assertCarouselEdges(view: Bun.WebView, artifacts: string) {
  await waitFor(view, "document.querySelector('[data-nav-row=trending]')!==null");
  for (const motion of ["no-preference", "reduce"]) {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: motion }],
    });
    for (const width of [1920, 3840]) {
      await view.resize(width, (width * 9) / 16);
      await waitFor(view, `innerWidth===${width}`);
      await view.evaluate(
        "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
      );
      for (const label of ["Trending titles", "Your Apps"]) {
        const selector = `ol[aria-label=${JSON.stringify(label)}]`;
        const rail = `document.querySelector(${JSON.stringify(selector)})`;
        const content = `${rail}.lastElementChild.previousElementSibling`;
        const first = `${rail}.firstElementChild`;
        const endVisibility = `getComputedStyle(${rail}.querySelector('[data-nav-rail-end]')).visibility`;
        const left = (item: string) => `${rail}.getBoundingClientRect().left+${item}.offsetLeft`;
        const anchor = `(${rail}.parentElement.getBoundingClientRect().left+parseFloat(getComputedStyle(${rail}).paddingLeft))`;
        expect(await view.evaluate(endVisibility)).toBe("hidden");
        await view.evaluate(
          `${content}.querySelector('[data-nav-id]').focus({preventScroll:true})`,
        );
        expect(await view.evaluate(endVisibility)).toBe("visible");
        expect(await view.evaluate(`Math.abs(${left(content)}-${anchor})<=1`)).toBe(true);
        await view.press("ArrowRight");
        await waitFor(
          view,
          `document.activeElement===${first}.querySelector('[data-nav-id]')&&Math.abs(${left(first)}-${anchor})<=1`,
        );
        expect(await view.evaluate(endVisibility)).toBe("hidden");
        await focusVisible(view);
        expect(
          await view.evaluate(`(() => {
            const rail = ${rail};
            const before = document.activeElement;
             const ringTarget = control => control.querySelector('[data-focus-ring]') ?? control;
             const ring = control => getComputedStyle(ringTarget(control)).outlineColor;
            const expected = ring(before);
            const resting = ring(rail.children[1].querySelector('[data-nav-id]'));
            before.dispatchEvent(new KeyboardEvent('keydown', {
              key: 'ArrowRight', bubbles: true, cancelable: true, repeat: true,
            }));
            const after = document.activeElement;
             const target = ringTarget(after);
             const style = getComputedStyle(target);
            const margin = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
             const bounds = target.getBoundingClientRect();
            const clip = rail.parentElement.getBoundingClientRect();
            return {
              changed: before !== after,
              visibleRing: expected !== resting,
              newRing: ring(after) === expected,
              previousRingCleared: ring(before) === resting,
              insideClip: bounds.left - margin >= clip.left && bounds.right + margin <= clip.right &&
                bounds.top - margin >= clip.top && bounds.bottom + margin <= clip.bottom,
              tileMotion: getComputedStyle(after.closest('li')).transitionDuration !== '0s',
            };
          })()`),
        ).toEqual({
          changed: true,
          visibleRing: true,
          newRing: true,
          previousRingCleared: true,
          insideClip: true,
          tileMotion: motion === "no-preference",
        });
        await view.evaluate(`${first}.querySelector('[data-nav-id]').focus({preventScroll:true})`);
      }
      await Bun.write(`${artifacts}/start-${motion}-${width}.png`, await view.screenshot());
    }
  }
  await checkRailEligibilityAfterFocus(view);
}

async function checkRailEligibilityAfterFocus(view: Bun.WebView) {
  const rail = "document.querySelector('ol[aria-label=\"Trending titles\"]')";
  await view.evaluate(`(() => {
    const rail = ${rail};
    const [first, second, ...tail] = rail.querySelectorAll('[data-nav-id]:not([data-nav-rail-end])');
    first.focus({ preventScroll: true });
    second.addEventListener('focus', () => {
      for (const control of tail) control.inert = true;
    }, { once: true });
    window.restoreRail = () => {
      for (const control of tail) control.inert = false;
      delete window.restoreRail;
    };
  })()`);
  try {
    await view.press("ArrowRight");
    expect(
      await view.evaluate(`document.activeElement === ${rail}.children[1].querySelector('a')`),
    ).toBe(true);
    expect(
      await view.evaluate(
        `getComputedStyle(${rail}.querySelector('[data-nav-rail-end]')).visibility`,
      ),
    ).toBe("visible");
    await view.press("ArrowRight");
    expect(
      await view.evaluate(`document.activeElement === ${rail}.children[0].querySelector('a')`),
    ).toBe(true);
  } finally {
    await view.evaluate("window.restoreRail()");
  }
}

export async function assertCarouselReturn(view: Bun.WebView, artifacts: string) {
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await waitFor(view, "document.querySelector('[data-nav-id=trending-movie-1003596]')!==null");
  await view.evaluate("document.querySelector('[data-nav-id=trending-tab-today]').focus()");
  await view.press("ArrowDown");
  await focused(view, "trending-movie-693134");
  await view.press("ArrowRight");
  await view.press("ArrowRight");
  await focused(view, "trending-movie-1003596");
  await view.press("ArrowUp");
  await focused(view, "trending-tab-today");
  await view.press("ArrowUp");
  await focused(view, JSON.stringify(["youtube.leanback.v4", "preview"]));
  await view.press("ArrowDown");
  await focused(view, "trending-tab-today");
  await view.press("ArrowDown");
  expect(await view.evaluate(active)).toBe("trending-movie-1003596");
  await focusVisible(view);

  for (let count = 0; count < 5; count += 1) await view.press("ArrowRight");
  await focused(view, "trending-movie-693134");
  await focusVisible(view);
  await Bun.write(`${artifacts}/carousel-wrap.png`, await view.screenshot());
  const last = await view.evaluate(`document.activeElement.closest('ol')
    .querySelector('[data-nav-rail-end]').closest('li').previousElementSibling
    .querySelector('[data-nav-id]').dataset.navId`);
  await view.press("ArrowLeft");
  expect(await view.evaluate(active)).toBe(last);
  await focusVisible(view);
}

async function click(view: Bun.WebView, selector: string) {
  await view.evaluate(
    `document.querySelector(${JSON.stringify(selector)}).focus({preventScroll:true})`,
  );
  await view.scrollTo(selector);
  await focusVisible(view);
  await view.click(selector);
}

function favorite(index: number, action = "remove") {
  return JSON.stringify([index === 0 ? punctuation : `configured.${index}`, action]);
}

async function seed(view: Bun.WebView, count: number) {
  await view.evaluate(
    `localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(
      JSON.stringify({
        version: 1,
        favorites: Array.from({ length: count }, (_, index) => ({
          name: `Favorite ${index}`,
          appId: index === 0 ? punctuation : `configured.${index}`,
        })),
      }),
    )})`,
  );
  await view.evaluate("history.replaceState(null,'','?route=%2Ffavorites')");
  await view.reload();
  await waitFor(
    view,
    `document.querySelectorAll('[aria-label="Pinned apps"] li').length===${count}`,
  );
}

async function external(view: Bun.WebView, ids: readonly string[]) {
  await view.evaluate(
    `(()=>{const key=${JSON.stringify(key)};const data=JSON.parse(localStorage.getItem(key));data.favorites=data.favorites.filter(item=>!${JSON.stringify(ids)}.includes(item.appId));localStorage.setItem(key,JSON.stringify(data));window.dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}))})()`,
  );
}

export async function assertNavigation(view: Bun.WebView, artifacts: string) {
  await waitFor(view, "document.querySelector('#home-heading')!==null");
  await waitFor(view, `${wallpaperElement}?.hasAttribute('data-photo')`);
  const initialWallpaper = await view.evaluate(wallpaper);
  expect(initialWallpaper).toMatch(/\/wallpapers\/[a-f0-9]+\.webp/);
  expect(
    await view.evaluate(`new Promise(resolve=>{
      const image=new Image();
      image.onload=()=>{
        const {left, width, top}=${wallpaperElement}.getBoundingClientRect();
        resolve(left===0 && top===0 && width===document.documentElement.clientWidth &&
          getComputedStyle(${wallpaperElement}).backgroundSize==='cover');
      };
      image.onerror=()=>resolve(false);
      image.src=${wallpaper}.slice(5,-2);
    })`),
  ).toBe(true);
  expect(
    await view.evaluate(`(()=>{
      const welcome=document.querySelector('[data-slot="home-welcome"]');
      return welcome.getBoundingClientRect().width>document.documentElement.clientWidth*0.9;
    })()`),
  ).toBe(true);
  expect(
    await view.evaluate(`(()=>{
      const welcome=document.querySelector('[data-slot="home-welcome-content"]');
      const apps=document.querySelector('section[aria-label="Your Apps"]');
      const shelfGap=parseFloat(getComputedStyle(document.querySelector('[data-slot="home"]')).rowGap);
      return Math.abs(apps.getBoundingClientRect().top-welcome.getBoundingClientRect().bottom
        -shelfGap)<1;
    })()`),
  ).toBe(true);
  expect(await view.evaluate("document.querySelectorAll('input').length")).toBe(0);
  await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 30, y: 30 });
  await focused(view, JSON.stringify(["youtube.leanback.v4", "preview"]));
  await view.press("ArrowDown");
  await focused(view, "trending-tab-today");
  await view.press("ArrowDown");
  await focused(view, "trending-movie-693134");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#film-title')!==null");
  expect(await view.evaluate(`${wallpaperElement}===null`)).toBe(true);
  await focused(view, "detail-back");
  await view.press("Enter");
  await focused(view, "trending-movie-693134");
  await waitFor(view, `${wallpaperElement}?.hasAttribute('data-photo')`);
  expect(await view.evaluate(wallpaper)).toBe(initialWallpaper);
  await view.press("ArrowUp");
  await focused(view, "trending-tab-today");
  await view.press("ArrowUp");
  await focused(view, JSON.stringify(["youtube.leanback.v4", "preview"]));
  await view.press("ArrowUp");
  await view.evaluate("window.scrollTo({top:0,behavior:'instant'})");
  await Bun.write(`${artifacts}/navigation-directional-start.png`, await view.screenshot());
  await focused(view, "screen-tabs");
  await view.press("ArrowLeft");
  await focused(view, "overview");
  await view.press("ArrowRight");
  await focused(view, "explore");
  await view.press("ArrowRight");
  await waitFor(view, "document.querySelector('h1')?.textContent==='Settings'");
  await focused(view, "settings");
  await view.press("ArrowLeft");
  await focused(view, "explore");
  await view.press("ArrowLeft");
  await waitFor(view, "document.querySelector('#home-heading')!==null");
  await focused(view, "overview");
  const homeUrl = await view.evaluate("location.href");
  for (const direction of ["Right", "Right", "Left", "Left", "Right", "Right"]) {
    await view.press(`Arrow${direction}`);
  }
  await waitFor(
    view,
    "document.querySelector('main h1')?.textContent === 'Settings' && scrollY===0",
  );
  expect(await view.evaluate("new URL(location.href).searchParams.get('route')")).toBe("/settings");
  await focused(view, "settings");
  await view.press("ArrowLeft");
  await view.press("ArrowLeft");
  await waitFor(view, "document.querySelector('#home-heading') && scrollY === 0");
  expect(await view.evaluate("location.href")).toBe(homeUrl);
  await focused(view, "overview");
  await view.press("ArrowDown");
  await focused(view, JSON.stringify(["youtube.leanback.v4", "preview"]));
  await view.press("ArrowRight");
  await focused(view, JSON.stringify(["netflix", "preview"]));
  await view.press("ArrowDown");
  await focused(view, "trending-tab-today");
  await view.press("ArrowDown");
  await focused(view, "trending-movie-693134");
  await view.evaluate("document.querySelector('[data-nav-id=trending-movie-1368337]').focus()");
  await focused(view, "trending-movie-1368337");
  for (let index = 0; index < 5; index += 1) await view.press("ArrowRight");
  await focused(view, "trending-tv-291507");
  await focusVisible(view);
  expect(
    await view.evaluate(
      "(()=>{const r=document.activeElement.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()",
    ),
  ).toBe(true);
  await Bun.write(`${artifacts}/navigation-film-rail.png`, await view.screenshot());
  await view.press("Enter");
  await waitFor(view, "document.querySelector('h1')?.textContent==='The Body'");
  await focused(view, "detail-back");
  await view.press("ArrowDown");
  await focused(view, "video-wl7uj7n7DoY");
  await focusVisible(view);
  expect(
    await view.evaluate(
      "(()=>{const r=document.activeElement.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()",
    ),
  ).toBe(true);
  await view.evaluate("history.back()");
  await focused(view, "trending-tv-291507");
  await click(view, "[data-nav-id=settings]");
  await waitFor(view, "document.querySelector('#add-apps')!==null");
  await view.press("ArrowDown");
  await focused(view, "settings-pinned-apps");
  await view.press("ArrowRight");
  await focused(view, "add-apps");
  await view.press("ArrowDown");
  await focused(view, JSON.stringify(["youtube.leanback.v4", "later"]));
  await view.press("ArrowUp");
  await view.press("Enter");
  await view.press("ArrowDown");
  await focused(view, "app-search");
  await view.press("ArrowDown");
  await focused(view, JSON.stringify(["youtube.leanback.v4", "later"]));
  await view.evaluate(
    `(()=>{const key=${JSON.stringify(key)};localStorage.setItem(key,'{"version":1,"favorites":[]}');window.dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}))})()`,
  );
  await waitFor(view, "document.querySelectorAll('[aria-label=\"Pinned apps\"] li').length===0");
  await view.evaluate("document.querySelector('#app-search').focus()");
  await focused(view, "app-search");
  const beforeSearch = await view.evaluate("window.navigationProbe.commits");
  await view.type("abcdef");
  await waitFor(view, `window.navigationProbe.commits > ${String(beforeSearch)}`);
  await waitFor(
    view,
    "document.querySelector('#app-picker').textContent.includes('No apps match your search.')",
  );
  await view.press("ArrowLeft");
  expect(await view.evaluate("document.activeElement.selectionStart")).toBe(5);
  await view.press("ArrowUp");
  await focused(view, "add-apps");
  await view.press("ArrowDown");
  await focused(view, "app-search");
  await view.press("Enter");
  await focused(view, "app-search");
  expect(await view.evaluate("document.querySelector('#app-search').value")).toBe("abcdef");
  expect(await view.evaluate("document.querySelectorAll('li').length")).toBe(0);
  await view.press("Tab");
  await focused(view, "clear-app-search");
  await view.press("Enter");
  await focused(view, "app-search");
  await waitFor(view, `document.querySelector('[aria-label="Pin Aurora"]') !== null`);
  await view.press("Enter");
  await focused(view, JSON.stringify(["com.aurora.gamestream", "pin"]));
  await seed(view, 1);
  const persisted = await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
  await click(view, "#add-apps");
  await view.evaluate("document.querySelector('#app-search').focus()");
  await view.press("Enter");
  await focused(view, JSON.stringify(["com.aurora.gamestream", "pin"]));
  await view.evaluate("document.querySelector('[aria-label=\"Pin YouTube\"]').focus()");
  await view.press("ArrowDown");
  await focused(view, favorite(0));
  await view.press("ArrowUp");
  await focused(view, JSON.stringify(["youtube.leanback.v4", "pin"]));
  await view.press("ArrowDown");
  await focused(view, favorite(0));
  expect(await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)).toBe(persisted);
  await view.evaluate(
    "(()=>{const button=document.createElement('button');button.id='navigation-outside';button.textContent='Outside scope';document.body.append(button)})()",
  );
  await view.press("Tab");
  await focused(view, favorite(0, "visibility"));
  await view.press("Tab");
  await focused(view, "back-to-top");
  await view.press("Tab");
  expect(await view.evaluate("document.activeElement.id")).toBe("navigation-outside");
  await view.press("Tab", { modifiers: ["Shift"] });
  await focused(view, "back-to-top");
  await view.press("Tab", { modifiers: ["Shift"] });
  await focused(view, favorite(0, "visibility"));
  await view.press("Tab", { modifiers: ["Shift"] });
  await focused(view, favorite(0));
  await view.evaluate("document.querySelector('#navigation-outside').remove()");
  await Bun.write(`${artifacts}/navigation-singleton.png`, await view.screenshot());
}

export async function assertLongList(view: Bun.WebView, artifacts: string) {
  await seed(view, 32);
  await view.resize(1920, 1080);
  const requests: string[] = [];
  function request(event: Event) {
    const parsed = decodeRequest(event);
    if (/^https?:/.test(parsed.data.request.url)) requests.push(parsed.data.request.url);
  }

  view.addEventListener("Network.requestWillBeSent", request);
  try {
    await view.cdp("Network.emulateNetworkConditions", {
      offline: true,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await view.evaluate(
      "(()=>{window.launches=0;document.addEventListener('homescreen:launch',()=>window.launches++)})()",
    );
    const persisted = await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
    await view.scrollTo('[aria-label="Unpin Favorite 0"]');
    expect(
      await view.evaluate(
        "(()=>{const row=document.querySelector('[aria-label=\"Pinned apps\"] li');return row.getBoundingClientRect().width<=innerWidth&&[...row.querySelectorAll('button')].every(node=>node.getBoundingClientRect().width>=56)})()",
      ),
    ).toBe(true);
    await view.evaluate("document.querySelector('[aria-label=\"Unpin Favorite 0\"]').focus()");
    await view.press("Enter");
    await focused(view, favorite(1));
    await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 30, y: 30 });
    await focused(view, favorite(1));
    await view.press("ArrowDown");
    await focused(view, favorite(2));
    await view.press("ArrowUp");
    await focused(view, favorite(1));
    await view.press("ArrowLeft");
    await focused(view, favorite(1, "later"));
    await view.press("ArrowLeft");
    await focused(view, "settings-pinned-apps");
    await view.evaluate("document.querySelector('[aria-label=\"Unpin Favorite 1\"]').focus()");
    await focused(view, favorite(1));
    await view.press("Tab");
    await focused(view, favorite(1, "visibility"));
    await view.press("Tab");
    await focused(view, favorite(2, "earlier"));
    await view.press("Tab", { modifiers: ["Shift"] });
    await focused(view, favorite(1, "visibility"));
    await view.press("Tab", { modifiers: ["Shift"] });
    await focused(view, favorite(1));
    const probe = await measureRepeatedDown(view);
    expect(probe).toEqual({ commits: 0, rectangles: 0 });
    await view.evaluate(
      `Array.from(document.querySelectorAll('[data-nav-id]')).find(node=>node.dataset.navId===${JSON.stringify(favorite(29))}).focus({preventScroll:true})`,
    );
    await view.press("ArrowDown");
    await focused(view, favorite(30));
    await view.press("ArrowDown");
    await focused(view, favorite(31));
    await view.press("ArrowDown");
    await focused(view, "back-to-top");
    await focusVisible(view);
    expect(
      await view.evaluate(
        "(()=>{const r=document.activeElement.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()",
      ),
    ).toBe(true);
    expect(await view.evaluate("document.activeElement.matches(':focus-visible')")).toBe(true);
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    await Bun.write(`${artifacts}/navigation-list-scrolled.png`, await view.screenshot());
    await view.evaluate(
      `Array.from(document.querySelectorAll('[data-nav-id]')).find(node=>node.dataset.navId===${JSON.stringify(favorite(31))}).focus({preventScroll:true})`,
    );
    await external(view, ["configured.31"]);
    await focused(view, favorite(30));
    await view.press("Space");
    await focused(view, favorite(29));
    await view.press("ArrowLeft");
    await focused(view, favorite(29, "earlier"));
    await view.press("Enter");
    await focused(view, favorite(29, "earlier"));
    await view.press("ArrowRight");
    await focused(view, favorite(29, "later"));
    await view.press("ArrowRight");
    await focused(view, favorite(29));
    await view.press("ArrowRight", { modifiers: ["Shift"] });
    await focused(view, favorite(29));
    expect(await view.evaluate("window.launches")).toBe(0);
    expect(requests).toEqual([]);
    expect(await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)).not.toBe(persisted);
    const deliberateWork = await measureDeliberateWork(view);
    expect(deliberateWork.commits).toBeGreaterThan(0);
    expect(deliberateWork.rectangles).toBeGreaterThan(0);
    await Bun.write(
      `${artifacts}/navigation-probe.json`,
      JSON.stringify({
        probe,
        deliberateWork,
        requests,
        physicalRemoteEvidence: false,
      }),
    );
  } finally {
    view.removeEventListener("Network.requestWillBeSent", request);
  }
}

async function measureDeliberateWork(view: Bun.WebView) {
  await view.evaluate(`(() => {
    const start = ${JSON.stringify(favorite(1))};
    document.querySelector('[data-nav-id=' + CSS.escape(start) + ']').focus();
    document.addEventListener('keydown', () => {
      document.activeElement.getBoundingClientRect();
      const key = ${JSON.stringify(key)};
      const preferences = JSON.parse(localStorage.getItem(key));
      preferences.favorites.find(item => item.appId === 'configured.15').name = 'Probe update';
      localStorage.setItem(key, JSON.stringify(preferences));
      window.dispatchEvent(new StorageEvent('storage', {key, storageArea: localStorage}));
    }, { once: true });
  })()`);
  return measureRepeatedDown(view);
}

async function measureRepeatedDown(view: Bun.WebView) {
  await view.evaluate(`(() => {
    const before = window.navigationProbe.commits;
    const readRectangle = Element.prototype.getBoundingClientRect;
    let rectangles = 0;
    Element.prototype.getBoundingClientRect = function () {
      rectangles++;
      return readRectangle.call(this);
    };
    window.stopNavigationProbe = () => {
      Element.prototype.getBoundingClientRect = readRectangle;
      delete window.stopNavigationProbe;
      return { commits: window.navigationProbe.commits - before, rectangles };
    };
  })()`);
  let probe;
  try {
    const arrow = { key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 };
    await view.cdp("Input.dispatchKeyEvent", { ...arrow, type: "keyDown", autoRepeat: false });
    await view.cdp("Input.dispatchKeyEvent", { ...arrow, type: "keyDown", autoRepeat: true });
    await view.cdp("Input.dispatchKeyEvent", { ...arrow, type: "keyUp" });
    await focused(view, favorite(3));
    await view.evaluate(
      "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
    );
  } finally {
    probe = await view.evaluate("window.stopNavigationProbe()");
  }
  return decodeNavigationProbe(probe);
}

export async function assertHistory(view: Bun.WebView, artifacts: string) {
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: "Object.defineProperty(document, 'startViewTransition', { value: undefined })",
  });
  await seed(view, 3);
  expect(await view.evaluate("typeof document.startViewTransition")).toBe("undefined");
  await view.evaluate(
    `Array.from(document.querySelectorAll('[data-nav-id]')).find(node=>node.dataset.navId===${JSON.stringify(favorite(0))}).focus()`,
  );
  await view.press("ArrowDown");
  await focused(view, favorite(1));
  const before = await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
  await click(view, "[data-nav-id=settings-tv]");
  await waitFor(view, "document.querySelector('#default-home-heading')");
  await focused(view, "settings-tv");
  await view.evaluate("history.back()");
  await focused(view, favorite(1));
  expect(await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)).toBe(before);
  await click(view, "[data-nav-id=settings-tv]");
  await external(view, ["configured.1"]);
  await view.evaluate("history.back()");
  await focused(view, favorite(2));
  await click(view, "[data-nav-id=settings-tv]");
  await external(view, ["configured.2"]);
  await view.evaluate("history.back()");
  await focused(view, favorite(0));
  await click(view, "[data-nav-id=settings-tv]");
  await external(view, [punctuation]);
  await view.evaluate("history.back()");
  await focused(view, "add-apps");
  await view.evaluate(
    "(()=>{history.pushState(null,'','?route=%2Fsettings%3Fsearch%3Donly');window.dispatchEvent(new PopStateEvent('popstate'))})()",
  );
  await focused(view, "add-apps");
  await view.press("Tab", { modifiers: ["Shift"] });
  await focused(view, "settings-back-home");
  await view.press("ArrowUp");
  await view.press("ArrowUp");
  await view.press("ArrowUp");
  await view.press("ArrowUp");
  await focused(view, "screen-tabs");
  await waitFor(view, "document.querySelector('#favorites-heading')");
  await click(view, "nav a");
  await focused(view, "overview");
  await view.press("ArrowRight");
  await focused(view, "explore");
  await view.press("ArrowRight");
  await waitFor(view, "document.querySelector('h1')?.textContent==='Settings'");
  await focused(view, "settings");
  await view.evaluate(
    "(()=>{history.pushState(null,'','?route=%2Fmissing');window.dispatchEvent(new PopStateEvent('popstate'))})()",
  );
  await waitFor(view, "document.querySelector('h1')?.textContent==='Screen not found'");
  await focused(view, "screen-tabs");
  await view.press("ArrowLeft");
  await focused(view, "overview");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('#home-heading')!==null");
  await focused(view, "overview");
  const previousWallpaper = await view.evaluate("document.documentElement.dataset.homeWallpaper");
  await view.reload();
  await waitFor(view, "document.querySelector('#home-heading')!==null");
  expect(await view.evaluate("document.documentElement.dataset.homeWallpaper")).not.toBe(
    previousWallpaper,
  );
  expect(await view.evaluate("document.activeElement===document.body")).toBe(true);
  expect(before).toContain("configured.1");
  await click(view, "[data-nav-id=settings]");
  await waitFor(view, "document.querySelector('h1')?.textContent==='Settings'");
  await focused(view, "settings");
  await Bun.write(`${artifacts}/navigation-history.png`, await view.screenshot());
}
