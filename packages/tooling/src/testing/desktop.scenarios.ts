import { expect } from "bun:test";
import { z } from "zod";
import { assertFocusMotion } from "./focus.scenarios";

export function desktopAssertions({
  view,
  url,
  directory,
  requests,
  waitFor,
}: {
  view: Bun.WebView;
  url: string;
  directory: string;
  requests: readonly string[];
  waitFor: (expression: string) => Promise<void>;
}) {
  async function heading(text: string) {
    await waitFor(`document.querySelector('h1')?.textContent===${JSON.stringify(text)}`);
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
    await heading(
      initial === "/settings"
        ? "Settings"
        : initial
          ? "Screen not found"
          : "Unable to load recommendations",
    );
    expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
    if (!initial) {
      expect(
        await view.evaluate(`Array.from(document.querySelectorAll('nav a'), link => ({
          page: link.getAttribute('aria-current'),
          ring: getComputedStyle(link).boxShadow.includes('inset'),
        }))`),
      ).toEqual([
        { page: "page", ring: true },
        { page: null, ring: false },
      ]);
      await Bun.write(`${directory}/overview.png`, await view.screenshot());
      await view.press("Tab");
      expect(await view.evaluate("document.activeElement?.textContent.trim()")).toBe("Home");
      await view.press("Tab");
      expect(await view.evaluate("document.activeElement?.textContent")).toBe(" Settings");
      expect(await view.evaluate("getComputedStyle(document.activeElement).outlineStyle")).toBe(
        "solid",
      );
      await view.press("Enter");
      await heading("Settings");
    } else {
      await view.reload();
      await heading(initial === "/settings" ? "Settings" : "Screen not found");
      await clickNavigation("nav a");
      await heading("Unable to load recommendations");
      expect(await view.evaluate("document.querySelectorAll('input').length")).toBe(0);
      await clickNavigation("nav a:nth-child(2)");
      await heading("Settings");
    }
    expect(
      await view.evaluate(
        "getComputedStyle(document.querySelector('nav a[aria-current=page]')).boxShadow.includes('inset')",
      ),
    ).toBe(true);
    await Bun.write(`${directory}/settings.png`, await view.screenshot());
    expect(await view.evaluate("document.querySelector('#app-search')===null")).toBe(true);
    expect(await view.evaluate("document.querySelector('#add-apps')!==null")).toBe(true);
    await view.reload();
    await heading("Settings");
    await view.evaluate("history.back()");
    await heading("Unable to load recommendations");
    await view.evaluate("history.forward()");
    await heading("Settings");
    await clickNavigation("nav a");
    await heading("Unable to load recommendations");
    await clickNavigation("nav a:nth-child(2)");
    await heading("Settings");
    expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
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
    ).toBe("rgb(32, 42, 57)");
    await view.evaluate("document.querySelector('#enabled').focus()");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("secondary");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("icon-enabled");
    expect(await view.evaluate("document.activeElement.matches(':focus-visible')")).toBe(true);
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    await waitFor("getComputedStyle(document.activeElement).outlineColor==='rgb(185, 221, 255)'");
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineColor")).toBe(
      "rgb(185, 221, 255)",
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
    const tree = z
      .object({
        nodes: z.array(
          z.object({
            ignored: z.boolean(),
            role: z.object({ value: z.string() }),
            name: z.object({ value: z.string() }).optional(),
          }),
        ),
      })
      .parse(await view.cdp("Accessibility.getFullAXTree"));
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
    await assertFocusMotion(view, directory);
  }

  return { product, button };
}
