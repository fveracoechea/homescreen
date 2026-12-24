import { expect } from "bun:test";

export async function assertFocusMotion(view: Bun.WebView, directory: string) {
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
    { control: "#focus-tabs-tab-first", ring: "[role=tablist]" },
    { control: "#focus-input", ring: "#focus-input" },
    { control: "#focus-portrait", ring: "#focus-portrait [data-focus-ring]" },
  ];
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
  });
  await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
  await view.press("Tab");
  for (const target of targets) {
    expect(
      await view.evaluate(`(() => {
        const control = document.querySelector(${JSON.stringify(target.control)});
        const ring = document.querySelector(${JSON.stringify(target.ring)});
        control.blur();
        const style = getComputedStyle(ring);
        void style.outlineColor;
        for (const animation of ring.getAnimations()) animation.finish();
        const before = style.outlineColor;
        control.focus();
        void style.outlineColor;
        const entering = ring.getAnimations().find(
          (entry) => entry.transitionProperty === 'outline-color'
        );
        if (!entering) return { control: control.id, entering: false };
        entering.pause();
        entering.currentTime = 50;
        const middle = style.outlineColor;
        const offset = style.outlineOffset;
        entering.finish();
        const visible = style.outlineColor;
        control.blur();
        void style.outlineColor;
        const leaving = ring.getAnimations().find(
          (entry) => entry.transitionProperty === 'outline-color' &&
            entry.playState !== 'finished'
        );
        if (!leaving) return { control: control.id, leaving: false };
        leaving.finish();
        return {
          fadesIn: before !== middle && middle !== visible,
          fadesOut: style.outlineColor === before,
          visible: visible === 'rgb(136, 192, 208)',
          stationary: style.outlineOffset === offset,
          duration: entering.effect.getTiming().duration,
        };
      })()`),
    ).toEqual({
      fadesIn: true,
      fadesOut: true,
      visible: true,
      stationary: true,
      duration: 100,
    });
  }
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  for (const target of targets) {
    expect(
      await view.evaluate(`(() => {
        const control = document.querySelector(${JSON.stringify(target.control)});
        const ring = document.querySelector(${JSON.stringify(target.ring)});
        control.focus();
        const style = getComputedStyle(ring);
        return {
          control: control.id,
          color: style.outlineColor,
          outline: style.outlineStyle,
          immediate: parseFloat(style.transitionDuration) < 0.001,
        };
      })()`),
    ).toEqual({
      control: target.control.slice(1),
      color: "rgb(136, 192, 208)",
      outline: "solid",
      immediate: true,
    });
  }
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
