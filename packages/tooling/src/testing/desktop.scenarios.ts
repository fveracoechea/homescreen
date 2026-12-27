import { expect } from "bun:test";
import { Schema } from "effect";
import { assertImmediateFocusRings } from "./focus.scenarios";

const AccessibilityValue = Schema.Struct({ value: Schema.String });
const decodeAccessibilityTree = Schema.decodeUnknownSync(
  Schema.Struct({
    nodes: Schema.Array(
      Schema.Struct({
        ignored: Schema.Boolean,
        role: AccessibilityValue,
        name: Schema.optional(AccessibilityValue),
      }),
    ),
  }),
);

interface DesktopAssertionsInput {
  view: Bun.WebView;
  url: string;
  directory: string;
  requests: readonly string[];
  scriptRequests: ReadonlySet<string>;
  waitFor: (expression: string) => Promise<void>;
}

export function desktopAssertions(input: DesktopAssertionsInput) {
  const { view, url, directory, requests, scriptRequests, waitFor } = input;
  async function heading(text: string) {
    await waitFor(`document.querySelector('h1')?.textContent===${JSON.stringify(text)}`);
  }

  async function offlineHome() {
    await waitFor(
      "document.querySelector('#home-heading') && document.querySelector('[data-nav-id=retry-home]')",
    );
  }

  async function clickNavigation(selector: string) {
    await view.evaluate(
      `document.querySelector(${JSON.stringify(selector)}).focus({preventScroll:true})`,
    );
    await view.scrollTo(selector);
    await view.click(selector, { timeout: 2500 });
  }

  async function settingsNavigation() {
    const sidebar = 'nav[aria-label="Settings"]';
    const selected = `document.querySelector(${JSON.stringify(`${sidebar} [aria-current=page]`)})`;
    const active = "document.activeElement";
    const focus = (id: string) => waitFor(`${active}.dataset.navId===${JSON.stringify(id)}`);
    await focus("settings-pinned-apps");
    await view.press("ArrowDown");
    await focus("settings-tv");
    expect(await view.evaluate(`${selected}.textContent.trim()`)).toBe("Pinned apps");
    expect(await view.evaluate("document.querySelector('#default-home-heading')")).toBeNull();
    expect(
      await view.evaluate(`getComputedStyle(${active}).backgroundColor !== getComputedStyle(${selected}).backgroundColor &&
        getComputedStyle(${active}).outlineStyle === 'solid'`),
    ).toBe(true);
    await view.press("Enter");
    await waitFor("document.querySelector('#tv-settings-heading')");
    await focus("settings-tv");
    expect(await view.evaluate(`${selected}.textContent.trim()`)).toBe("TV");
    expect(await view.evaluate("document.querySelector('#favorites-heading')")).toBeNull();
    await Bun.write(`${directory}/settings-tv.png`, await view.screenshot());
    await view.press("ArrowRight");
    await focus("settings-content");
    await view.press("ArrowLeft");
    await focus("settings-tv");
    await view.click(`${sidebar} [data-nav-id=settings-credits]`);
    await waitFor("document.querySelector('#credits-heading')");
    await focus("settings-credits");
    expect(await view.evaluate(`${selected}.textContent.trim()`)).toBe("Credits");
    await Bun.write(`${directory}/settings-credits.png`, await view.screenshot());
    await view.press("ArrowRight");
    await focus("wallpaper-credit-0");
    await view.press("ArrowLeft");
    await focus("settings-credits");

    for (const [path, id, content] of [
      ["/settings", "settings-pinned-apps", "#favorites-heading"],
      ["/settings/tv", "settings-tv", "#default-home-heading"],
      ["/settings/credits", "settings-credits", "#credits-heading"],
      ["/favorites", "settings-pinned-apps", "#favorites-heading"],
    ] as const) {
      const direct = new URL(url);
      direct.searchParams.set("route", path);
      await view.navigate(direct.href);
      const canonicalPath = path === "/favorites" ? "/settings" : path;
      const assertPage = async () => {
        await waitFor(`document.querySelector(${JSON.stringify(content)})`);
        await focus(id);
        expect(await view.evaluate("location.pathname")).toBe(direct.pathname);
        expect(await view.evaluate("new URL(location.href).searchParams.get('route')")).toBe(
          canonicalPath,
        );
      };
      await assertPage();
      await view.reload();
      await assertPage();
      if (id === "settings-pinned-apps") {
        await view.press("ArrowRight");
        await focus("add-apps");
        await view.press("ArrowLeft");
        await focus(id);
      }
      await clickNavigation(`${sidebar} [data-nav-id=settings-back-home]`);
      await offlineHome();
      expect(await view.evaluate("new URL(location.href).searchParams.has('route')")).toBe(false);
      expect(await view.evaluate(`${active}.getAttribute('aria-label')`)).toBe("Preview YouTube");
    }
  }

  async function product() {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    const initial = new URL(url).searchParams.get("route");
    if (initial) await heading(initial === "/settings" ? "Settings" : "Screen not found");
    else await offlineHome();
    if (initial === "/settings") {
      expect(
        await view.evaluate(`Array.from(document.querySelectorAll('nav[aria-label="Settings"] a'),
          link => [link.textContent.trim(), link.getAttribute("aria-current")])`),
      ).toEqual([
        ["Pinned apps", "page"],
        ["TV", null],
        ["Credits", null],
        ["Back to Home", null],
      ]);
      expect(await view.evaluate("document.querySelector('#favorites-heading')?.textContent")).toBe(
        "Pinned apps",
      );
      expect(await view.evaluate("document.querySelector('#credits-heading')")).toBeNull();
      expect(await view.evaluate("document.querySelector('#default-home-heading')")).toBeNull();
      await settingsNavigation();
      await view.navigate(url);
      await heading("Settings");
    }
    expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
    expect(
      await view.evaluate("Array.from(document.scripts, ({ type, src }) => ({ type, src }))"),
    ).toEqual([{ type: "", src: new URL("./main.js", url).href }]);
    if (!initial) {
      expect(
        await view.evaluate(`(() => {
          const nav = document.querySelector('nav[aria-label="Screens"]');
          const wallpaper = document.querySelector('[data-slot=home-wallpapers]');
          const current = nav.querySelector('a[aria-current="page"]');
          const indicator = nav.querySelector('.screen-tab-indicator');
          return {
            navTop: nav.getBoundingClientRect().top,
            wallpaperTop: wallpaper.getBoundingClientRect().top,
            current: current.textContent.trim(),
            marked: getComputedStyle(indicator).opacity === '1' &&
              Math.abs(indicator.getBoundingClientRect().left - current.getBoundingClientRect().left) < 1,
          };
        })()`),
      ).toEqual({ navTop: 0, wallpaperTop: 0, current: "Home", marked: true });
      await Bun.write(`${directory}/overview.png`, await view.screenshot());
      expect(await view.evaluate("document.activeElement.getAttribute('aria-label')")).toBe(
        "Preview YouTube",
      );
      await view.press("Tab", { modifiers: ["Shift"] });
      expect(await view.evaluate("document.activeElement?.dataset.navId")).toBe("screen-tabs");
      expect(
        await view.evaluate(`(() => {
          const toolbar = document.activeElement;
          const current = toolbar.querySelector('[aria-current="page"]');
          return [getComputedStyle(toolbar).outlineStyle, getComputedStyle(current).backgroundColor];
        })()`),
      ).toEqual(["none", "rgb(37, 42, 52)"]);
      await view.cdp("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
      });
      await view.evaluate(`(() => {
        const indicator = document.querySelector('.screen-tab-indicator');
        indicator.addEventListener('transitionrun', event => {
          if (event.propertyName === 'transform') indicator.dataset.sliding = 'true';
        });
      })()`);
      await view.press("ArrowRight");
      await waitFor("document.querySelector('#explore-controls')");
      await waitFor("document.querySelector('.screen-tab-indicator[data-sliding]')");
      await view.cdp("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "reduce" }],
      });
      await view.press("ArrowRight");
      await heading("Settings");
      expect(await view.evaluate("document.activeElement?.textContent.trim()")).toBe("Settings");
      expect(
        await view.evaluate(`(() => {
          const link = getComputedStyle(document.activeElement);
          return {
            outline: link.outlineStyle,
            background: link.backgroundColor,
            decoration: link.textDecorationLine,
          };
        })()`),
      ).toEqual({
        outline: "none",
        background: "rgb(37, 42, 52)",
        decoration: "none",
      });
      await view.press("Tab");
      expect(
        await view.evaluate(`(() => {
          const list = document.querySelector('.screen-tab-list');
          const current = list.querySelector('[aria-current="page"]');
          return {
            bar: getComputedStyle(list).backgroundColor,
            current: getComputedStyle(current).backgroundColor,
            hasDividers: Array.from(list.querySelectorAll('a')).some(tab =>
              parseFloat(getComputedStyle(tab).borderInlineStartWidth) > 0),
          };
        })()`),
      ).toEqual({ bar: "rgb(9, 17, 29)", current: "rgba(0, 0, 0, 0)", hasDividers: false });
      await view.press("Tab", { modifiers: ["Shift"] });
      await view.press("ArrowLeft");
      await waitFor("document.querySelector('#explore-controls')");
      await view.press("ArrowLeft");
      await offlineHome();
      expect(await view.evaluate("document.activeElement?.textContent.trim()")).toBe("Home");
      await clickNavigation("[data-nav-id=settings]");
      await heading("Settings");
    } else {
      await view.reload();
      await heading(initial === "/settings" ? "Settings" : "Screen not found");
      await clickNavigation("nav a");
      await offlineHome();
      expect(await view.evaluate("document.querySelectorAll('input').length")).toBe(0);
      await clickNavigation("[data-nav-id=settings]");
      await heading("Settings");
    }
    expect(
      await view.evaluate(`(() => {
        const link = document.querySelector('nav[aria-label="Screens"] a[aria-current=page]');
        const indicator = link.parentElement.querySelector('.screen-tab-indicator');
        return {
          label: link.textContent.trim(),
          marked: getComputedStyle(indicator).opacity === '1' &&
            Math.abs(indicator.getBoundingClientRect().left - link.getBoundingClientRect().left) < 1,
          gradient: getComputedStyle(document.querySelector('#main').parentElement)
            .backgroundImage.startsWith('radial-gradient('),
        };
      })()`),
    ).toEqual({ label: "Settings", marked: true, gradient: true });
    await Bun.write(`${directory}/settings.png`, await view.screenshot());
    expect(await view.evaluate("document.querySelector('#app-search')===null")).toBe(true);
    expect(await view.evaluate("document.querySelector('#add-apps')!==null")).toBe(true);
    await view.reload();
    await heading("Settings");
    await view.evaluate("history.back()");
    await offlineHome();
    await view.evaluate("history.forward()");
    await heading("Settings");
    await clickNavigation("nav a");
    await offlineHome();
    await clickNavigation("[data-nav-id=settings]");
    await heading("Settings");
    if (!initial) {
      await view.press("ArrowRight");
      await heading("Inputs");
      await waitFor("document.querySelector('[data-nav-id=input-HDMI_1]')");
      expect(await view.evaluate("document.activeElement?.dataset.navId")).toBe("inputs");
      await view.press("ArrowDown");
      expect(await view.evaluate("document.activeElement?.dataset.navId")).toBe("input-HDMI_1");
      expect(await view.evaluate("new URL(location.href).searchParams.get('route')")).toBe(
        "/inputs",
      );
      await view.reload();
      await heading("Inputs");
      await waitFor("document.querySelector('[data-nav-id=input-HDMI_1]')");
    }
    expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
    expect([...scriptRequests]).toEqual([new URL("./main.js", url).href]);
    expect(requests).toEqual([]);
  }

  async function button() {
    await heading("Button examples");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("enabled");
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    await view.press("Enter");
    await view.press("Space");
    await view.click("#enabled");
    expect(await view.evaluate("document.querySelector('#events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    await view.click("#disabled");
    await view.click("#busy");
    expect(await view.evaluate("document.querySelector('#events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    expect(await view.evaluate("document.querySelector('#busy').getAttribute('aria-busy')")).toBe(
      "true",
    );
    expect(
      await view.evaluate("getComputedStyle(document.querySelector('#disabled')).opacity"),
    ).toBe("0.5");
    expect(
      await view.evaluate("getComputedStyle(document.querySelector('#secondary')).backgroundColor"),
    ).toBe("rgb(59, 66, 82)");
    await view.evaluate("document.querySelector('#enabled').focus()");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("secondary");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("icon-enabled");
    expect(await view.evaluate("document.activeElement.matches(':focus-visible')")).toBe(true);
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    await waitFor("getComputedStyle(document.activeElement).outlineColor==='rgb(136, 192, 208)'");
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineColor")).toBe(
      "rgb(136, 192, 208)",
    );
    await view.press("Enter");
    await view.press("Space");
    await view.click("#icon-enabled svg");
    expect(await view.evaluate("document.querySelector('#icon-events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    await view.click("#icon-disabled");
    await view.click("#icon-busy");
    expect(await view.evaluate("document.querySelector('#icon-events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    expect(await view.evaluate("document.querySelector('#icon-busy').disabled")).toBe(true);
    expect(
      await view.evaluate("document.querySelector('#icon-busy').getAttribute('aria-busy')"),
    ).toBe("true");
    expect(
      await view.evaluate(
        "document.querySelector('#icon-enabled [aria-hidden=true] svg').getAttribute('focusable')",
      ),
    ).toBe("false");
    const tree = decodeAccessibilityTree(await view.cdp("Accessibility.getFullAXTree"));
    for (const label of ["Refresh status", "Disabled refresh", "Busy refresh"]) {
      expect(tree.nodes).toContainEqual({
        ignored: false,
        role: { value: "button" },
        name: { value: label },
      });
    }
    expect(
      tree.nodes.some((node) => !node.ignored && node.name?.value === "Decorative refresh"),
    ).toBe(false);
    await view.evaluate("document.querySelector('#icon-enabled').focus()");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).not.toBe("icon-disabled");
    expect(await view.evaluate("document.activeElement?.id")).not.toBe("icon-busy");
    await Bun.write(`${directory}/icon-button.png`, await view.screenshot());
    await assertImmediateFocusRings(view, directory);
  }

  return { product, button };
}
