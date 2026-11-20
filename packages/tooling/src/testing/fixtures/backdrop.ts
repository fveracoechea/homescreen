import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "backdrop-blend",
    source: "apps/tv/src/components/backdrop.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          for (const width of [420, 1280, 1920]) {
            await view.resize(width, 780);
            await view.evaluate("document.querySelector('img').decode()");
            const screenshot = await view.screenshot();
            await Bun.write(`${artifacts}/bright-banner-${width}.png`, screenshot);
            expect(
              await view.evaluate(`new Promise((resolve,reject)=>{
                const image=new Image();
                image.onerror=reject;
                image.onload=()=>{
                  const canvas=document.createElement('canvas');
                  canvas.width=image.width;
                  canvas.height=image.height;
                  const context=canvas.getContext('2d');
                  context.drawImage(image,0,0);
                  const section=document.querySelector('section').getBoundingClientRect();
                  const expected=getComputedStyle(document.documentElement)
                    .backgroundColor.match(/\\d+/g).map(Number);
                  resolve([4,16,32].every(offset=>{
                    const pixel=context.getImageData(
                      Math.floor(innerWidth*0.8),Math.floor(section.bottom-offset),1,1
                    ).data;
                    return expected.every((channel,index)=>pixel[index]===channel);
                  }));
                };
                image.src=${JSON.stringify(`data:image/png;base64,${Buffer.from(await screenshot.arrayBuffer()).toString("base64")}`)};
              })`),
            ).toBe(true);
          }
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];
