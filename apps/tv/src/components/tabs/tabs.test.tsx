import { expect, test } from "bun:test";
import { render } from "preact";
import { Window } from "happy-dom";
import { Tabs } from "./tabs";

test("tabs expose selection and move keyboard focus without activating a different panel", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  const selections: string[] = [];
  try {
    render(
      <Tabs
        id="films"
        label="Films"
        value="a"
        options={[
          { value: "a", label: "First" },
          { value: "b", label: "Second" },
        ]}
        onSelect={(value) => selections.push(value)}
      />,
      root,
    );
    const tabs = root.querySelectorAll<HTMLButtonElement>("[role=tab]");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(root.querySelector("[role=tablist]")?.classList.contains("p-0.5")).toBe(true);
    expect(tabs[0]?.classList.contains("min-h-6")).toBe(true);
    expect(tabs[0]?.classList.contains("py-0.5")).toBe(true);
    expect(tabs[0]?.classList.contains("leading-tight")).toBe(true);
    expect(tabs[0]?.classList.contains("min-h-[var(--control-size)]")).toBe(false);
    expect(tabs[0]?.tabIndex).toBe(0);
    expect(tabs[1]?.tabIndex).toBe(-1);
    tabs[0]?.focus();
    tabs[0]?.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
    );
    expect(document.activeElement?.id).toBe("films-tab-b");
    expect(selections).toEqual([]);
    tabs[1]?.click();
    expect(selections).toEqual(["b"]);
    expect(tabs[1]?.getAttribute("aria-controls")).toBe("films-panel");
  } finally {
    render(null, root);
  }
});
