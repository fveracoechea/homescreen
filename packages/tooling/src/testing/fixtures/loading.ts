import { expect } from "bun:test";
import {
  discoveryRpcResponse,
  filmFixture,
  filmRpcResponse,
  weatherRpcResponse,
} from "@homescreen/tv/testing/media-fixtures";
import type { BrowserScenario } from "../scenario";
import { fixtureMedia, withLocalFilmFixtureImages } from "../media-server";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Loading condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}

export const scenarios = [1280, 420].map((width): BrowserScenario => ({
  name: `loading-layout-${width}`,
  source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
  async setup({ fileUrl, artifacts }) {
    const home = Promise.withResolvers<void>();
    const details = Promise.withResolvers<void>();
    const images = Promise.withResolvers<void>();
    const selected = filmFixture();
    const imagePath = selected.film.poster?.slice(1);
    if (!imagePath) throw new Error("Missing loading fixture image");
    const film = {
      ...selected.film,
      title: "A long movie title that spans two lines",
      artwork: `https://image.tmdb.org/t/p/w780${imagePath.replace("/media", "")}`,
      poster: `https://image.tmdb.org/t/p/w500${imagePath.replace("/media", "")}`,
      cast: [],
      trailers: [],
    };
    const index = withLocalFilmFixtureImages(await Bun.file(new URL(fileUrl)).text());
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(request) {
        const url = new URL(request.url);
        const weather = await weatherRpcResponse(request);
        if (weather) return weather;
        if (url.pathname === "/media/discovery" || url.pathname === "/media/rpc") {
          if (url.pathname === "/media/rpc") {
            const response = await filmRpcResponse(request.clone(), async (id) => {
              if (id !== "693134") await details.promise;
              return { ...selected, film: { ...film, id: Number(id) } };
            });
            if (response) return response;
          }
          await home.promise;
          if (url.pathname === "/media/rpc")
            return discoveryRpcResponse(request, {
              source: "live",
              items: Array.from({ length: 8 }, (_, index) => ({
                id: film.id + index,
                title: film.title,
                overview: film.overview,
                year: film.year,
                artwork: null,
                poster: null,
                kind: "movie",
                trailer: null,
              })),
            });
          return Response.json({
            source: "live",
            items: Array.from({ length: 8 }, (_, index) => ({
              ...film,
              id: film.id + index,
              kind: "movie",
              trailer: null,
            })),
          });
        }
        if (url.pathname === imagePath) {
          await images.promise;
          return new Response(Bun.file(new URL(`../data${imagePath}`, import.meta.url)));
        }
        if (url.pathname === "/main.js" || url.pathname === "/styles.css")
          return new Response(Bun.file(new URL(`.${url.pathname}`, fileUrl)));
        const media = await fixtureMedia(url.pathname, fileUrl);
        if (media) return media;
        return new Response(index, { headers: { "content-type": "text/html" } });
      },
    });
    return {
      url: server.url.href,
      async stop() {
        home.resolve();
        details.resolve();
        images.resolve();
        await server.stop(true);
      },
      async run(view) {
        await view.resize(width, 800);
        await waitFor(
          view,
          "document.querySelector('#home-heading') && document.querySelector('#trending-panel output')",
        );
        const shelves =
          "document.querySelector('#trending-heading').getBoundingClientRect().top+scrollY";
        const posterSize = `(()=>{
          const {width,height}=document.querySelector('#trending-panel li > :first-child')
            .getBoundingClientRect();
          return {width,height};
        })()`;
        const initialTop = await view.evaluate(shelves);
        const initialPosterSize = await view.evaluate(posterSize);
        await Bun.write(`${artifacts}/home-loading.png`, await view.screenshot());
        home.resolve();
        await waitFor(view, "document.querySelector('#trending-panel [data-nav-id]')");
        expect(await view.evaluate(shelves)).toBe(initialTop);
        expect(await view.evaluate(posterSize)).toEqual(initialPosterSize);
        expect(await view.evaluate("document.documentElement.scrollWidth<=innerWidth")).toBe(true);
        await view.evaluate(`(()=>{
            window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
          })()`);
        await waitFor(view, "document.querySelector('[data-nav-row=popular]')");
        await view.evaluate("document.querySelectorAll('[data-nav-row=popular]')[2].click()");
        await waitFor(view, "document.querySelector('[aria-label=\"Loading movie details\"]')");
        expect(
          await view.evaluate(
            "document.querySelector('[aria-labelledby=detail-loading]').querySelector('[class*=animate-pulse]')===null",
          ),
        ).toBe(true);
        expect(await view.evaluate("scrollY")).toBe(0);
        const footer = "document.querySelector('footer').getBoundingClientRect().top+scrollY";
        const pendingFooter = await view.evaluate(footer);
        await Bun.write(`${artifacts}/details-loading.png`, await view.screenshot());
        details.resolve();
        await waitFor(view, "document.querySelector('#film-title')");
        expect(
          await view.evaluate("Array.from(document.images).every(image=>image.loading==='lazy')"),
        ).toBe(true);
        expect(await view.evaluate("scrollY")).toBe(0);
        expect(
          await view.evaluate(
            "document.querySelector('img[alt$=\"poster\"]').getBoundingClientRect().width",
          ),
        ).toBe(width >= 1024 ? 288 : 0);
        expect(await view.evaluate(footer)).toBeGreaterThan(0);
        expect(pendingFooter).toBeGreaterThan(800);
        const imageTop = await view.evaluate(footer);
        await Bun.write(`${artifacts}/details-before-images.png`, await view.screenshot());
        images.resolve();
        await waitFor(view, "document.querySelector('img[data-media-state=ready]')");
        expect(await view.evaluate(footer)).toBe(imageTop);
        await Bun.write(`${artifacts}/details-loaded.png`, await view.screenshot());
        await view.cdp("Emulation.setEmulatedMedia", {
          features: [{ name: "prefers-reduced-motion", value: "reduce" }],
        });
        expect(
          await view.evaluate(
            "getComputedStyle(document.querySelector('img[data-media-state=ready]')).animationName",
          ),
        ).toBe("none");
        await view.evaluate(`(()=>{
            window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
            document.querySelector('[data-nav-id=overview]').click();
          })()`);
        await waitFor(view, "document.querySelector('#home-heading')");
        expect(await view.evaluate("scrollY")).toBe(0);
      },
    };
  },
}));
