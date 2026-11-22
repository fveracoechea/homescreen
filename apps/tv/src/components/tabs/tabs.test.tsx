import { expect, test } from "bun:test";
import { render } from "preact";
import { useState } from "preact/hooks";
import { act } from "preact/test-utils";
import { Window } from "happy-dom";
import { Tabs } from "./tabs";

test("tabs activate on focus and keep selection in sync with keyboard navigation", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  const selections: string[] = [];
  function Example() {
    const [value, setValue] = useState("a");
    return (
      <Tabs
        id="films"
        label="Films"
        value={value}
        options={[
          { value: "a", label: "First" },
          { value: "b", label: "Second" },
        ]}
        onSelect={(next) => {
          selections.push(next);
          setValue(next);
        }}
      />
    );
  }

  try {
    await act(() => render(<Example />, root));
    const tabs = root.querySelectorAll<HTMLButtonElement>("[role=tab]");
    const [first, second] = tabs;
    if (!first || !second) throw new Error("Expected both tabs");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(root.querySelector("[role=tablist]")?.classList.contains("p-0.5")).toBe(true);
    expect(tabs[0]?.classList.contains("min-h-6")).toBe(true);
    expect(tabs[0]?.classList.contains("py-0.5")).toBe(true);
    expect(tabs[0]?.classList.contains("leading-tight")).toBe(true);
    expect(tabs[0]?.classList.contains("min-h-[var(--control-size)]")).toBe(false);
    expect(tabs[0]?.tabIndex).toBe(0);
    expect(tabs[1]?.tabIndex).toBe(-1);
    await act(() => tabs[0]?.focus());
    expect(selections).toEqual([]);
    await act(() => {
      tabs[0]?.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement?.id).toBe("films-tab-b");
    expect(selections).toEqual(["b"]);
    expect(second.getAttribute("aria-selected")).toBe("true");
    expect(second.tabIndex).toBe(0);
    expect(first.getAttribute("aria-selected")).toBe("false");
    expect(first.tabIndex).toBe(-1);
    expect(second.getAttribute("aria-controls")).toBe("films-panel");
    await act(() => {
      second.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement?.id).toBe("films-tab-a");
    expect(first.getAttribute("aria-selected")).toBe("true");
    expect(selections).toEqual(["b", "a"]);
    await act(() => second.click());
    expect(second.getAttribute("aria-selected")).toBe("true");
    expect(selections).toEqual(["b", "a", "b"]);
  } finally {
    await act(() => render(null, root));
  }
});
