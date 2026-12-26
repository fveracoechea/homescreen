import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Trailer condition timed out'));else requestAnimationFrame(check)}check()})`,
  );
}

export const scenarios = [
  {
    name: "trailer-carousel-anchored",
    source: "apps/tv/src/modules/trailers/videos.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        stop() {},
        async run(view) {
          await view.resize(1920, 1080);
          await waitFor(view, "document.querySelector('#official-trailers')!==null");
          await view.cdp("Emulation.setEmulatedMedia", {
            features: [{ name: "prefers-reduced-motion", value: "reduce" }],
          });
          expect(
            await view.evaluate(
              `(()=>{
                 const track=document.querySelector('#official-trailers');
                 const bounds=track.parentElement.getBoundingClientRect();
                 const [first, second, third, fourth, fifth]=track.children;
                 return [first, second, third, fourth].every(item=>{
                   const card=item.getBoundingClientRect();
                   return card.left>=bounds.left && card.right<=bounds.right+1;
                 }) && fifth.getBoundingClientRect().left<bounds.right &&
                   fifth.getBoundingClientRect().right>bounds.right;
               })()`,
            ),
          ).toBe(true);
          expect(await view.evaluate("document.querySelectorAll('button').length")).toBe(1);
          await view.evaluate("document.querySelector('[data-nav-row=videos]').focus()");
          for (let index = 0; index < 4; index += 1) await view.press("ArrowRight");
          await waitFor(view, "document.activeElement.dataset.navId==='video-X1aFkAkFASE'");
          expect(
            await view.evaluate(
              "(()=>{const r=document.activeElement.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()",
            ),
          ).toBe(true);
          expect(await view.evaluate("document.activeElement.matches(':focus-visible')")).toBe(
            true,
          );
          await Bun.write(`${artifacts}/videos-keyboard.png`, await view.screenshot());
          for (let index = 0; index < 4; index += 1) await view.press("ArrowLeft");
          await waitFor(view, "document.activeElement.dataset.navId==='video-X1aFkAkFASk'");
          await view.resize(2560, 1440);
          await waitFor(
            view,
            "innerWidth===2560&&document.documentElement.scrollWidth<=innerWidth",
          );
          expect(await view.evaluate("document.documentElement.scrollWidth<=innerWidth")).toBe(
            true,
          );
          await view.cdp("Input.dispatchMouseEvent", {
            type: "mouseWheel",
            x: 200,
            y: 160,
            deltaX: 400,
            deltaY: 0,
          });
          await view.evaluate(
            "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
          );
          expect(
            await view.evaluate(`(()=>{
               const track=document.querySelector('#official-trailers');
               return track.parentElement.scrollLeft===0 &&
                 Math.abs(track.getBoundingClientRect().left-track.parentElement.getBoundingClientRect().left)<1;
             })()`),
          ).toBe(true);
          await Bun.write(`${artifacts}/videos-2560.png`, await view.screenshot());
        },
      };
    },
  },
] satisfies readonly BrowserScenario[];
