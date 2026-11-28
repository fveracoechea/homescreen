import { expect } from "bun:test";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Custom app condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}

async function click(view: Bun.WebView, selector: string) {
  await view.evaluate(
    `document.querySelector(${JSON.stringify(selector)}).focus({preventScroll:true})`,
  );
  await view.scrollTo(selector);
  await view.click(selector, { timeout: 2500 });
}

async function fill(view: Bun.WebView, selector: string, text: string) {
  await view.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  expect(await view.evaluate("document.activeElement.id")).toBe(selector.slice(1));
  await view.press("Home");
  await view.press("End", { modifiers: ["Shift"] });
  await view.type(text);
  expect(await view.evaluate(`document.querySelector(${JSON.stringify(selector)}).value`)).toBe(
    text,
  );
}

export async function assertCustomApps(view: Bun.WebView, artifacts: string) {
  await waitFor(view, "document.querySelector('#add-apps')!==null");
  await view.evaluate(
    `localStorage.setItem('homescreen.launcher.favorites','{"version":1,"favorites":[]}')`,
  );
  await view.reload();
  await waitFor(view, "document.querySelector('#add-apps')!==null");
  await click(view, '[data-nav-id="add-custom-app"]');
  await waitFor(view, "document.activeElement.id==='custom-name'");
  await click(view, '[data-nav-id="save-custom-app"]');
  await waitFor(
    view,
    "document.querySelector('#custom-name').getAttribute('aria-invalid')==='true'",
  );
  expect(await view.evaluate("document.activeElement.id")).toBe("custom-name");
  await fill(view, "#custom-name", "<b>My player</b>");
  await view.press("Enter");
  expect(await view.evaluate("document.activeElement.id")).toBe("custom-app-id");
  await fill(view, "#custom-app-id", "bad id");
  await click(view, '[data-nav-id="save-custom-app"]');
  await waitFor(view, "document.activeElement.id==='custom-app-id'");
  await fill(view, "#custom-app-id", "owner.player");
  await view.press("Home");
  await view.press("ArrowRight");
  expect(
    await view.evaluate("[document.activeElement.id,document.activeElement.selectionStart]"),
  ).toEqual(["custom-app-id", 1]);
  await view.press("Enter");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("check-custom-app");
  await view.press("ArrowRight");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("save-custom-app");
  await view.press("ArrowRight");
  expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("cancel-custom-app");
  await view.press("ArrowUp");
  expect(await view.evaluate("document.activeElement.id")).toBe("custom-app-id");
  await view.press("Enter");
  await waitFor(view, "document.activeElement.dataset.navId==='check-custom-app'");
  await view.press("Space");
  await waitFor(
    view,
    "document.querySelector('[aria-label=\"Custom installation status\"]').textContent.includes('Simulated installation')",
  );
  expect(
    await view.evaluate("document.querySelectorAll('[aria-label=\"Pinned apps\"] li').length"),
  ).toBe(0);
  await click(view, '[data-nav-id="save-custom-app"]');
  await waitFor(view, "document.querySelector('#custom-name')===null");
  expect(await view.evaluate("document.querySelector('b')===null")).toBe(true);
  await click(view, '[aria-label="Pin <b>My player</b>"]');
  await click(view, '[aria-label="Edit <b>My player</b>"]');
  await fill(view, "#custom-app-id", "netflix");
  await view.press("Enter");
  await view.press("ArrowRight");
  await view.press("Enter");
  await waitFor(
    view,
    "document.querySelector('#custom-save-error').textContent.includes('already belongs')",
  );
  expect(await view.evaluate("document.activeElement.id")).toBe("custom-app-id");
  expect(await view.evaluate("document.activeElement.getAttribute('aria-describedby')")).toContain(
    "custom-save-error",
  );
  await fill(view, "#custom-name", "Renamed player");
  await fill(view, "#custom-app-id", "owner.renamed");
  await view.press("Enter");
  await view.press("ArrowRight");
  await view.press("Enter");
  await waitFor(view, "document.activeElement.getAttribute('aria-label')==='Unpin Renamed player'");
  await view.reload();
  await waitFor(view, "document.querySelector('[aria-label=\"Edit Renamed player\"]')!==null");
  expect(
    await view.evaluate(
      "[...document.querySelectorAll('[aria-label=\"Pinned apps\"] h3')].map(node=>node.textContent)",
    ),
  ).toEqual(["Renamed player"]);
  await click(view, '[aria-label="Delete Renamed player"]');
  await waitFor(view, "document.activeElement.textContent.trim()==='Keep app'");
  await view.press("Escape");
  await waitFor(
    view,
    "document.activeElement.getAttribute('aria-label')==='Delete Renamed player'",
  );
  await click(view, "nav a");
  await waitFor(view, "document.querySelector('[aria-label=\"Preview Renamed player\"]')!==null");
  await click(view, '[aria-label="Preview Renamed player"]');
  await waitFor(
    view,
    "document.body.textContent.includes('Simulated launch; no app was launched')",
  );
  await view.evaluate("history.back()");
  await waitFor(view, "document.querySelector('#add-apps')!==null");
  await click(view, '[aria-label="Delete Renamed player"]');
  await click(view, '[data-nav-id="confirm-delete-custom-app"]');
  await waitFor(view, "document.querySelector('[aria-label=\"Edit Renamed player\"]')===null");
  expect(await view.evaluate("document.activeElement.textContent.trim()")).toBe("Add custom app");
  expect(
    await view.evaluate("document.querySelectorAll('[aria-label=\"Pinned apps\"] li').length"),
  ).toBe(0);
  await click(view, '[data-nav-id="add-custom-app"]');
  await view.press("Escape");
  await waitFor(view, "document.querySelector('#custom-name')===null");
  await Bun.write(`${artifacts}/custom-editor-deleted.png`, await view.screenshot());
}
