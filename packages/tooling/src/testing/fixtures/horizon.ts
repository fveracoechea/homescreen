import { expect } from "bun:test";
import { mediaResponse, weatherRpcResponse } from "@homescreen/tv/testing/media-fixtures";
import { nordWallpapers } from "../../../../../apps/tv/src/design-tokens/theme";
import { serveMediaFixture } from "../media-server";
import type { BrowserScenario } from "../scenario";

const clock = '[data-slot="home-clock"]';
const current = '[data-slot="weather-current"]';
const hourly = '[data-slot="weather-hourly"]';
const tile = '[aria-label="Preview YouTube"]';
const wallpaper = '[data-slot="home-wallpaper"]';
const weatherError = {
  _tag: "Failure",
  cause: [{ _tag: "Fail", error: { _tag: "WeatherUnavailable" } }],
};

function weatherExit() {
  const hour = 3_600_000;
  const start = Math.floor(Date.now() / hour) * hour;
  const hourly = [53, 55, 55, 57, 57, 56, 54, 51, 49, 47, 47, 46, 44].map((temperatureF, index) => {
    const timestamp = start + (index + 1) * hour;
    const clockHour = new Date(timestamp).getHours();
    return {
      timestamp,
      temperatureF,
      humidityPercent: null,
      conditionCode: [2, 1, 0, 0, 1, 2, 3, 61, 61, 3, 2, 0, 0][index],
      isDay: clockHour >= 7 && clockHour < 18,
    };
  });
  return {
    _tag: "Success",
    value: {
      weather: {
        temperatureF: 52.4,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        conditionCode: 2,
        isDay: true,
        hourly,
        nextDays: [],
      },
    },
  };
}

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(`new Promise((resolve, reject) => {
    const end = performance.now() + 3000;
    function check() {
      if (${expression}) resolve(true);
      else if (performance.now() > end) reject(new Error(${JSON.stringify(expression)}));
      else requestAnimationFrame(check);
    }
    check();
  })`);
}

interface SetPhotoInput {
  view: Bun.WebView;
  file: string;
}

async function setPhoto(input: SetPhotoInput) {
  const { view, file } = input;
  await view.evaluate(`(async () => {
    const image = new Image();
    image.src = '/wallpapers/${file}';
    await image.decode();
    document.querySelector('${wallpaper}').style.backgroundImage = 'url("' + image.src + '")';
  })()`);
}

async function expectForecastFits(view: Bun.WebView) {
  expect(
    await view.evaluate(`(() => {
      const row = document.querySelector('${hourly}');
      const bounds = row.getBoundingClientRect();
      const welcome = document.querySelector('${clock}').getBoundingClientRect();
      const current = document.querySelector('${current}').getBoundingClientRect();
      const welcomeBounds = row.parentElement.getBoundingClientRect();
      const apps = document.querySelector('section[aria-label="Your Apps"]').getBoundingClientRect();
      const backdrop = document.querySelector('[data-slot="home-wallpapers"]').getBoundingClientRect();
      const items = [...row.children].map(item => item.getBoundingClientRect());
      const first = items[0];
      const last = items.at(-1);
      const gap = items[1].left - first.right;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      return items.length === 12 && gap > 0 && items.every((rect, index) => {
        const previous = items[index - 1];
        return rect.top === first.top && (!previous || Math.abs(rect.left - previous.right - gap) < 1) &&
          row.children[index].scrollWidth <= row.children[index].clientWidth;
      }) &&
        Math.abs(first.left - welcomeBounds.left) < 1 &&
        Math.abs(last.right - welcomeBounds.right) < 1 &&
        bounds.bottom < backdrop.bottom && backdrop.bottom < apps.top &&
        welcome.right < current.left && bounds.top - current.bottom >= 3 * rem &&
        document.documentElement.scrollWidth <= innerWidth;
    })()`),
  ).toBe(true);
}

async function expectFirstTileVisible(view: Bun.WebView) {
  await waitFor(view, `document.activeElement === document.querySelector('${tile}')`);
  await waitFor(
    view,
    "getComputedStyle(document.activeElement).outlineColor === 'rgb(136, 192, 208)'",
  );
  await waitFor(view, "document.activeElement.closest('li')?.getAnimations().length === 0");
  expect(
    await view.evaluate(`(() => {
      const active = document.activeElement;
      const style = getComputedStyle(active);
      const ring = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const track = active.closest('[data-nav-carousel]');
      const rail = track.parentElement.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(track).columnGap);
      const tiles = Array.from(track.querySelectorAll('[data-nav-row="app-tiles"]:not([data-nav-rail-end])'))
        .slice(0, 8).map((button, index, buttons) => {
          const r = button.getBoundingClientRect();
          const width = parseFloat(getComputedStyle(button).width);
          const logo = button.querySelector('img')?.getBoundingClientRect();
          const slot = button.parentElement;
          const previous = buttons[index - 1]?.parentElement;
          return {
            square: Math.abs(r.width - r.height) < 1 && Math.abs(width / rem - 8) < 0.01,
            spaced: Math.abs(slot.offsetWidth - width) < 1 && (!previous ||
              Math.abs(slot.offsetLeft - previous.offsetLeft - previous.offsetWidth - gap) <= 1),
            contained: !logo || (
              logo.top >= r.top && logo.bottom <= r.bottom &&
              logo.left >= r.left && logo.right <= r.right
            ),
            ringFits: r.left - ring >= rail.left && r.right + ring <= rail.right &&
              r.top - ring >= rail.top && r.bottom + ring <= Math.min(rail.bottom, innerHeight)
          };
        });
      return {
        squares: tiles.every(tile => tile.square),
        spaced: tiles.every(tile => tile.spaced),
        contained: tiles.every(tile => tile.contained),
        ringsFit: tiles.every(tile => tile.ringFits),
        focusVisible: active.matches(':focus-visible'),
        scrollY
      };
    })()`),
  ).toEqual({
    squares: true,
    spaced: true,
    contained: true,
    ringsFit: true,
    focusVisible: true,
    scrollY: 0,
  });
}

export const scenarios = [1920, 2560, 3840].map((width): BrowserScenario => ({
  name: `horizon-${width}`,
  source: "apps/tv/src/testing/navigation.browser.tsx",
  async setup({ fileUrl, artifacts }) {
    const release = Promise.withResolvers<void>();
    const failed = Promise.withResolvers<void>();
    let offline = false;
    const fixture = serveMediaFixture({
      fileUrl,
      async respond(request) {
        const response = await weatherRpcResponse(request, offline ? weatherError : weatherExit());
        if (!response) return mediaResponse(request);
        await release.promise;
        if (offline) failed.resolve();
        return response;
      },
    });
    return {
      url: fixture.url,
      stop() {
        release.resolve();
        return fixture.stop();
      },
      async run(view) {
        await view.resize(width, (width * 9) / 16);
        await expectFirstTileVisible(view);
        await waitFor(view, `document.querySelector('${tile} img')?.naturalWidth > 0`);
        await waitFor(view, `document.querySelector('${wallpaper}')?.hasAttribute('data-photo')`);
        await setPhoto({ view, file: nordWallpapers[1].file });
        const tileTop = `document.querySelector('${tile}').getBoundingClientRect().top`;
        const initialTop = await view.evaluate(tileTop);
        expect(await view.evaluate(`!document.querySelector('${hourly}')`)).toBe(true);
        expect(
          await view.evaluate(`document.querySelector('${tile}').parentElement.textContent`),
        ).toBe("");
        await Bun.write(`${artifacts}/home-weather-loading.png`, await view.screenshot());
        release.resolve();
        await waitFor(view, `document.querySelectorAll('${hourly} li').length === 12`);
        await expectForecastFits(view);
        await expectFirstTileVisible(view);
        expect(await view.evaluate(tileTop)).toBe(initialTop);
        await Bun.write(`${artifacts}/home-bright.png`, await view.screenshot());
        await setPhoto({ view, file: nordWallpapers[0].file });
        await Bun.write(`${artifacts}/home-dark.png`, await view.screenshot());
        await view.evaluate(`document.querySelector('${tile} img').src = 'data:,'`);
        await waitFor(view, `document.querySelector('${tile}').textContent === 'YouTube'`);
        await expectFirstTileVisible(view);
        expect(await view.evaluate(tileTop)).toBe(initialTop);
        await Bun.write(`${artifacts}/home-logo-fallback.png`, await view.screenshot());

        offline = true;
        await view.reload();
        await failed.promise;
        await waitFor(view, "document.querySelector('[data-nav-row=trending]')");
        expect(
          await view.evaluate(
            `!!document.querySelector('${clock}') && !document.querySelector('${current}, ${hourly}')`,
          ),
        ).toBe(true);
        await view.evaluate(`document.querySelector('${tile}').focus({preventScroll:true})`);
        await expectFirstTileVisible(view);
        expect(await view.evaluate(tileTop)).toBe(initialTop);
        await Bun.write(`${artifacts}/home-weather-unavailable.png`, await view.screenshot());
        await view.press("Enter");
        await waitFor(
          view,
          `document.querySelector('${tile}').parentElement.textContent.includes('Simulated launch')`,
        );
      },
    };
  },
}));
