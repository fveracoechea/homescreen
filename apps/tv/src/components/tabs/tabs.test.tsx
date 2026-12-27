import "../../testing/dom";
import { expect, test } from "bun:test";
import { createRoot } from "react-dom/client";
import { useState, act } from "react";
import { Window } from "happy-dom";
import { Tabs } from "./tabs";

test("arrows move tab focus and only activation changes selection", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  const selections: string[] = [];
  function Example() {
    const [value, setValue] = useState<"a" | "b">("a");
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
    await act(async () => rootView.render(<Example />));
    const tabs = root.querySelectorAll<HTMLButtonElement>("[role=tab]");
    const [first, second] = tabs;
    if (!first || !second) throw new Error("Expected both tabs");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(tabs[0]?.tabIndex).toBe(0);
    expect(tabs[1]?.tabIndex).toBe(-1);
    await act(async () => tabs[0]?.focus());
    expect(selections).toEqual([]);
    await act(async () => {
      tabs[0]?.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement?.id).toBe("films-tab-b");
    expect(selections).toEqual([]);
    expect(second.getAttribute("aria-selected")).toBe("false");
    expect(second.tabIndex).toBe(-1);
    expect(first.getAttribute("aria-selected")).toBe("true");
    expect(first.tabIndex).toBe(0);
    await act(async () => second.click());
    expect(selections).toEqual(["b"]);
    expect(second.getAttribute("aria-selected")).toBe("true");
    expect(second.tabIndex).toBe(0);
    expect(first.getAttribute("aria-selected")).toBe("false");
    expect(first.tabIndex).toBe(-1);
    expect(second.getAttribute("aria-controls")).toBe("films-panel");
    await act(async () => {
      second.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement?.id).toBe("films-tab-a");
    expect(first.getAttribute("aria-selected")).toBe("false");
    expect(selections).toEqual(["b"]);
    await act(async () => first.click());
    expect(first.getAttribute("aria-selected")).toBe("true");
    expect(selections).toEqual(["b", "a"]);
  } finally {
    await act(async () => rootView.unmount());
  }
});
