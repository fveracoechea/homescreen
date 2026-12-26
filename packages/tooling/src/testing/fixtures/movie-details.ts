import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";
import { assertDetails, assertCollections } from "./movie-details.scenarios";
import { serveMediaFixture } from "../media-server";

export const scenarios = [
  ...[
    {
      name: "movie-details-empty-videos",
      route: "/movies/1813355",
      headingId: "videos-heading",
      title: null,
    },
    {
      name: "movie-details-empty-watch-options",
      route: "/movies/1003596",
      headingId: "watch-heading",
      title: "No watch options listed for this region.",
    },
  ].map((empty): BrowserScenario => ({
    name: empty.name,
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const fixture = serveMediaFixture({ fileUrl });
      const url = new URL(fixture.url);
      url.searchParams.set("route", empty.route);
      return {
        url: url.href,
        stop: () => fixture.stop(),
        async run(view) {
          await view.resize(1920, 1080);
          await view.evaluate(
            "new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(document.querySelector('#film-title'))resolve(true);else if(Date.now()>end)reject(new Error('Missing film'));else requestAnimationFrame(check)}check()})",
          );
          const section = `document.querySelector('#${empty.headingId}').closest('section')`;
          if (empty.title === null) {
            expect(await view.evaluate(`document.querySelector('#${empty.headingId}')`)).toBeNull();
            expect(
              await view.evaluate("document.querySelector('#watch-heading').textContent"),
            ).toBe("Where to watch");
            return;
          }
          expect(await view.evaluate(`${section}.querySelector('p').textContent`)).toBe(
            empty.title,
          );
          expect(await view.evaluate(`${section}.getBoundingClientRect().height<192`)).toBe(true);
          expect(await view.evaluate(`${section}.querySelector('svg')===null`)).toBe(true);
          await view.scrollTo(`#${empty.headingId}`);
          await Bun.write(`${artifacts}/empty-desktop.png`, await view.screenshot());
          await view.resize(2560, 1440);
          await view.evaluate(
            "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
          );
          expect(await view.evaluate("document.documentElement.scrollWidth<=innerWidth")).toBe(
            true,
          );
          await view.scrollTo(`#${empty.headingId}`);
          await Bun.write(`${artifacts}/empty-2560.png`, await view.screenshot());
        },
      };
    },
  })),
  ...[
    { name: "movie-details-1920", width: 1920, height: 1080 },
    { name: "movie-details-2560", width: 2560, height: 1440 },
    { name: "movie-details-3840", width: 3840, height: 2160 },
  ].map((viewport): BrowserScenario => ({
    name: viewport.name,
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup(input) {
      return {
        ...serveMediaFixture({ fileUrl: input.fileUrl }),
        run: (view) => assertDetails({ view, artifacts: input.artifacts, ...viewport }),
      };
    },
  })),
  {
    name: "detail-videos-and-watch-fit",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const fixture = serveMediaFixture({ fileUrl });
      return {
        ...fixture,
        async run(view) {
          await view.resize(1920, 1080);
          for (const route of ["/movies/1507696", "/tv/213375"]) {
            const url = new URL(fixture.url);
            url.searchParams.set("route", route);
            await view.navigate(url.href);
            await view.evaluate(
              `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(document.querySelector('#videos-heading'))resolve(true);else if(Date.now()>end)reject(new Error('Missing videos'));else requestAnimationFrame(check)}check()})`,
            );
            expect(
              await view.evaluate(`(()=>{
                const list=document.querySelector('ol[aria-label="Official trailers"]');
                const videos=document.querySelector('#videos-heading').closest('section').getBoundingClientRect();
                const watch=document.querySelector('#watch-heading').closest('section').getBoundingClientRect();
                return list.children.length===2 && !list.hasAttribute('data-nav-carousel') &&
                  list.children[1].getBoundingClientRect().right<=videos.right+1 &&
                  videos.right<watch.left && Math.abs(videos.top-watch.top)<1;
              })()`),
            ).toBe(true);
            const cards = '[data-nav-row="videos"]';
            await view.evaluate(`document.querySelector('${cards}').focus()`);
            await view.press("ArrowRight");
            expect(
              await view.evaluate(
                `document.activeElement===document.querySelectorAll('${cards}')[1]`,
              ),
            ).toBe(true);
            await Bun.write(`${artifacts}/${route.split("/")[1]}.png`, await view.screenshot());
          }
        },
      };
    },
  },
  {
    name: "media-collections",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup(input) {
      return {
        ...serveMediaFixture({ fileUrl: input.fileUrl }),
        run: (view) => assertCollections(view, input.artifacts),
      };
    },
  },
] satisfies readonly BrowserScenario[];
