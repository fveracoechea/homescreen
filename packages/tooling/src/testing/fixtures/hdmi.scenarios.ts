import { expect } from "bun:test";
import { focus, waitFor } from "./launcher.scenarios";

const key = "homescreen.launcher.favorites";
const labels =
  "[...document.querySelectorAll('[aria-label=\"Pinned apps\"] h3')].map(node=>node.textContent)";
const legacy = JSON.stringify({
  version: 3,
  favorites: [
    { name: "My Moonlight", appId: "com.limelight.webos" },
    { name: "HDMI app", appId: "HDMI_1" },
  ],
  customApps: [{ name: "HDMI app", appId: "HDMI_1" }],
  visibility: [{ appId: "HDMI_1", hidden: true }],
});

export async function assertHdmiFavorites(view: Bun.WebView, artifacts: string) {
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.PalmSystem = {};
      window.tvRequests = [];
      window.consoleInput = {
        id:"com.webos.app.hdmi1", inputId:"HDMI_1", label:"Console", connected:true,
        params:{id:"uniqueId",value:"17"}
      };
      window.WebOSServiceBridge = class {
        call(uri, payload) {
          const method = uri.split('/').pop();
          const replies = {
            getInfo: {apiVersion:3,root:true,permitted:true},
            listApps: {subscribed:true,apps:[
              {id:"com.limelight.webos",title:"Moonlight",visible:true,systemApp:false}
            ]},
            listLaunchPoints: {subscribed:true,launchPoints:[]},
            getAppLoadStatus: {exist:true},
            launch: {},
          };
          window.tvRequests.push({method, payload:JSON.parse(payload)});
          if (method === "listInputs") {
            window.inputReply = this.onservicecallback;
            this.onservicecallback(JSON.stringify({
              returnValue:true, subscribed:true, inputs:[window.consoleInput]
            }));
          } else this.onservicecallback(JSON.stringify({
            returnValue:method in replies, ...replies[method]
          }));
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
  await view.evaluate(`localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(legacy)})`);
  await view.reload();
  await waitFor(view, `${labels}.length===2`);
  expect(await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)).toBe(legacy);
  await view.press("ArrowRight");
  await view.press("Enter");
  await waitFor(view, "!document.querySelector('#app-picker').hidden");
  expect(await view.evaluate(`document.querySelector('[aria-label="Pin Console"]')===null`)).toBe(
    true,
  );
  await view.press("Escape");
  await view.evaluate("document.querySelector('[data-nav-id=settings-back-home]').focus()");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('[data-nav-id=inputs]')!==null");
  await view.evaluate("document.querySelector('[data-nav-id=inputs]').focus()");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('[aria-label=\"Pin Console\"]')!==null");
  await view.evaluate("document.querySelector('[data-nav-id=input-HDMI_1]').focus()");
  await view.press("ArrowDown");
  await focus(view, "Pin Console");
  await view.evaluate(
    `window.inputReply(JSON.stringify({ returnValue:false, errorCode:'noPermission' }))`,
  );
  await waitFor(view, "document.activeElement?.dataset.navId === 'inputs-native-picker'");
  expect(await view.evaluate(`document.querySelector('[data-nav-id=input-HDMI_1]').disabled`)).toBe(
    true,
  );
  await view.evaluate("document.querySelector('[data-nav-id=inputs-refresh]').click()");
  await waitFor(view, `document.querySelector('[aria-label="Pin Console"]')?.disabled === false`);
  await view.evaluate(`document.querySelector('[aria-label="Pin Console"]').focus()`);
  await view.press("Enter");
  await focus(view, "Rename Console");
  await view.press("Enter");
  await waitFor(view, "document.activeElement?.getAttribute('aria-label')==='Display name'");
  await view.evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
    keyCode: 461, bubbles: true, cancelable: true
  }))`);
  await focus(view, "Rename Console");
  await view.press("Enter");
  await waitFor(view, "document.activeElement?.getAttribute('aria-label')==='Display name'");
  await view.evaluate("document.activeElement.select()");
  await view.type("Game room");
  await view.press("Enter");
  await focus(view, "Rename Game room");
  await Bun.write(`${artifacts}/hdmi-inputs.png`, await view.screenshot());
  await view.evaluate("document.querySelector('[data-nav-id=inputs-home-order]').focus()");
  await view.press("Enter");
  await waitFor(view, `${labels}.length===3`);
  expect(await view.evaluate(labels)).toEqual(["My Moonlight", "HDMI app", "Game room"]);
  await view.evaluate(`document.querySelector('[aria-label="Move Game room earlier"]').focus()`);
  await view.press("Enter");
  await view.press("Enter");
  await focus(view, "Move Game room later");
  expect(await view.evaluate(labels)).toEqual(["Game room", "My Moonlight", "HDMI app"]);
  expect(await view.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(key)}))`)).toEqual({
    ...JSON.parse(legacy),
    version: 4,
    favorites: [
      { inputId: "HDMI_1", name: "Game room" },
      { appId: "com.limelight.webos", name: "My Moonlight" },
      { appId: "HDMI_1", name: "HDMI app" },
    ],
  });
  await Bun.write(`${artifacts}/hdmi-home-order.png`, await view.screenshot());
  await view.reload();
  await waitFor(view, `${labels}.length===3`);
  expect(await view.evaluate(labels)).toEqual(["Game room", "My Moonlight", "HDMI app"]);
  expect(await view.evaluate("window.tvRequests.filter(({method})=>method==='launch')")).toEqual(
    [],
  );
  await view.evaluate("document.querySelector('[data-nav-id=settings-back-home]').focus()");
  await view.press("Enter");
  const tile = `document.querySelector('[aria-label="Open Game room"]')`;
  await waitFor(view, tile);
  expect(await view.evaluate(`document.querySelector('[aria-label="Open HDMI app"]')===null`)).toBe(
    true,
  );
  await view.evaluate(`(() => {
    ${tile}.focus();
    window.inputReply(JSON.stringify({
      returnValue:true, subscribed:true, inputs:[{...window.consoleInput, connected:false}]
    }));
  })()`);
  await waitFor(view, "document.body.textContent.includes('HDMI input disconnected')");
  await view.press("Enter");
  expect(await view.evaluate("window.tvRequests.filter(({method})=>method==='launch')")).toEqual(
    [],
  );
  expect(await view.evaluate(`document.activeElement===${tile}`)).toBe(true);
  await waitFor(
    view,
    `document.querySelector('[aria-label="Open My Moonlight"]')?.disabled === false`,
  );
  await view.press("ArrowRight");
  await focus(view, "Open My Moonlight");
  await view.evaluate(`${tile}.focus()`);
  await view.evaluate(`window.inputReply(JSON.stringify({
    returnValue:true, subscribed:true, inputs:[{
      ...window.consoleInput, label:'New device', params:{id:'uniqueId',value:'52'}
    }]
  }))`);
  await waitFor(view, "!document.body.textContent.includes('HDMI input disconnected')");
  await view.press("Enter");
  await waitFor(view, "window.tvRequests.some(({method})=>method==='launch')");
  expect(
    await view.evaluate(
      "window.tvRequests.filter(({method})=>method==='launch').map(({payload})=>payload)",
    ),
  ).toEqual([{ id: "com.webos.app.hdmi1", params: { id: "uniqueId", value: "52" } }]);
  expect(
    await view.evaluate("window.tvRequests.filter(({method})=>method.startsWith('set'))"),
  ).toEqual([]);
}
