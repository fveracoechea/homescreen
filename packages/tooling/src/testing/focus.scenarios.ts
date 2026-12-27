import { expect } from "bun:test";

export async function assertImmediateFocusRings(view: Bun.WebView, directory: string) {
  expect(
    await view.evaluate(
      "getComputedStyle(document.querySelector('[role=tab][aria-selected=true]')).backgroundColor",
    ),
  ).toBe("rgb(236, 239, 244)");
  const targets = [
    { control: "#enabled", ring: "#enabled" },
    { control: "#secondary", ring: "#secondary" },
    { control: "#icon-enabled", ring: "#icon-enabled" },
    { control: "#focus-link", ring: "#focus-link" },
    { control: "#focus-tabs-tab-first", ring: "[role=tablist]", offset: "0px" },
    { control: "#focus-input", ring: "#focus-input", offset: "0px" },
    { control: "#focus-portrait", ring: "#focus-portrait [data-focus-ring]" },
  ];
  await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
  await view.press("Tab");
  for (const motion of ["no-preference", "reduce"]) {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: motion }],
    });
    for (const target of targets) {
      expect(
        await view.evaluate(`(() => {
          const control = document.querySelector(${JSON.stringify(target.control)});
          const ring = document.querySelector(${JSON.stringify(target.ring)});
          const style = getComputedStyle(ring);
          control.blur();
          const resting = style.outlineColor;
          control.focus();
          const focused = {
            color: style.outlineColor,
            outline: style.outlineStyle,
            width: style.outlineWidth,
            offset: style.outlineOffset,
          };
          control.blur();
          return { control: control.id, resting, focused, blurred: style.outlineColor };
        })()`),
      ).toEqual({
        control: target.control.slice(1),
        resting: "rgba(0, 0, 0, 0)",
        focused: {
          color: "rgb(136, 192, 208)",
          outline: "solid",
          width: "3px",
          offset: target.offset ?? "5px",
        },
        blurred: "rgba(0, 0, 0, 0)",
      });
    }
  }
  await view.evaluate("document.querySelector('#focus-portrait').focus()");
  expect(
    await view.evaluate("getComputedStyle(document.querySelector('#focus-portrait')).outlineColor"),
  ).toBe("rgba(0, 0, 0, 0)");
  await Bun.write(`${directory}/focus-reduced-motion.png`, await view.screenshot());

  await view.click("#enabled");
  expect(
    await view.evaluate(`(() => {
      const tab = document.querySelector('#focus-tabs-tab-first');
      tab.focus();
      const style = getComputedStyle(tab.closest('[role=tablist]'));
      return {
        focused: document.activeElement === tab,
        focusVisible: tab.matches(':focus-visible'),
        color: style.outlineColor,
        outline: style.outlineStyle,
        width: style.outlineWidth,
        buttonOutline: getComputedStyle(tab).outlineStyle,
      };
    })()`),
  ).toEqual({
    focused: true,
    focusVisible: false,
    color: "rgb(136, 192, 208)",
    outline: "solid",
    width: "3px",
    buttonOutline: "none",
  });
  expect(
    await view.evaluate(`(() => {
      const tab = document.querySelector('#focus-tabs-tab-first');
      tab.blur();
      return getComputedStyle(tab.closest('[role=tablist]')).outlineColor;
    })()`),
  ).toBe("rgba(0, 0, 0, 0)");
}
