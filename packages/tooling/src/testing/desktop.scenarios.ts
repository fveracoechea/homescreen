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

  async function product() {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    const initial = new URL(url).searchParams.get("route");
    if (initial) await heading(initial === "/settings" ? "Settings" : "Screen not found");
    else await offlineHome();
    expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
    expect(
      await view.evaluate("Array.from(document.scripts, ({ type, src }) => ({ type, src }))"),
    ).toEqual([{ type: "", src: new URL("./main.js", url).href }]);
    if (!initial) {
      expect(
        await view.evaluate(`Array.from(document.querySelectorAll('nav a'), link => ({
          page: link.getAttribute('aria-current'),
          background: getComputedStyle(link).backgroundColor,
        }))`),
      ).toEqual([
        { page: "page", background: "rgb(236, 239, 244)" },
        { page: null, background: "rgba(0, 0, 0, 0)" },
        { page: null, background: "rgba(0, 0, 0, 0)" },
        { page: null, background: "rgba(0, 0, 0, 0)" },
      ]);
      await Bun.write(`${directory}/overview.png`, await view.screenshot());
      expect(await view.evaluate("document.activeElement.getAttribute('aria-label')")).toBe(
        "Preview YouTube",
      );
      await view.press("Tab", { modifiers: ["Shift"] });
      expect(await view.evaluate("document.activeElement?.dataset.navId")).toBe("screen-tabs");
      expect(
        await view.evaluate(
          "getComputedStyle(document.querySelector('[role=toolbar]')).outlineColor",
        ),
      ).toBe("rgb(136, 192, 208)");
      await view.press("ArrowRight");
      await waitFor("document.querySelector('#explore-controls')");
      await view.press("ArrowRight");
      await heading("Settings");
      expect(await view.evaluate("document.activeElement?.textContent")).toBe(" Settings");
      expect(
        await view.evaluate(`(() => {
          const link = getComputedStyle(document.activeElement);
           const nav = getComputedStyle(document.querySelector('[role=toolbar]'));
          return {
            linkOutline: link.outlineStyle,
            linkDecoration: link.textDecorationLine,
            navOutline: nav.outlineStyle,
            navColor: nav.outlineColor,
          };
        })()`),
      ).toEqual({
        linkOutline: "none",
        linkDecoration: "none",
        navOutline: "solid",
        navColor: "rgb(136, 192, 208)",
      });
      await view.press("Tab");
      expect(
        await view.evaluate(
          "getComputedStyle(document.querySelector('[role=toolbar]')).outlineColor",
        ),
      ).toBe("rgba(0, 0, 0, 0)");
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
      await view.evaluate(
        "getComputedStyle(document.querySelector('nav a[aria-current=page]')).backgroundColor",
      ),
    ).toBe("rgb(236, 239, 244)");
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
