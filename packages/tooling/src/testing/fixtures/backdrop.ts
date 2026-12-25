import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "backdrop-blend",
    source: "apps/tv/src/components/backdrop/backdrop.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          for (const width of [1920, 2560, 3840]) {
            await view.resize(width, (width * 9) / 16);
            await view.evaluate(`new Promise((resolve,reject)=>{
              const end=Date.now()+2500;
              function check(){
                const image=document.querySelector('img');
                if(image.complete && image.naturalWidth>0) resolve(true);
                else if(Date.now()>end) reject(new Error('Backdrop image did not load'));
                else requestAnimationFrame(check);
              }
              check();
            })`);
            expect(
              await view.evaluate(`(()=>{
                const image=document.querySelector('img');
                const artwork=image.getBoundingClientRect();
                const section=document.querySelector('section').getBoundingClientRect();
                return Math.abs(artwork.right-section.right)<1
                  && Math.abs(artwork.height-section.height)<1
                  && Math.abs(
                    artwork.width/artwork.height-image.naturalWidth/image.naturalHeight
                  )<0.01;
              })()`),
            ).toBe(true);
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
                  const scale = innerWidth / 1920;
                  const bottomBlends=[4,16,32].every(offset=>{
                    const pixel=context.getImageData(
                      Math.floor(innerWidth*0.8),Math.floor(section.bottom-offset*scale),1,1
                    ).data;
                    return expected.every((channel,index)=>pixel[index]===channel);
                  });
                  const artwork=document.querySelector('img').getBoundingClientRect();
                  const edgeBlends=artwork.left<=0 || [-4,0,4].every(offset=>{
                    const pixel=context.getImageData(
                      Math.floor(artwork.left+offset),
                      Math.floor(section.top+section.height/2),1,1
                    ).data;
                    return expected.every((channel,index)=>
                      Math.abs(pixel[index]-channel)<=2
                    );
                  });
                  resolve(bottomBlends && edgeBlends);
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
