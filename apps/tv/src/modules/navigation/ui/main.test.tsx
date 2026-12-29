import "../../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { useState, act } from "react";
import { Tabs } from "../../../components/tabs/tabs";
import { Scope } from "./main";

test("vertical navigation returns to the selected tab from above and below", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  function Example() {
    const [value, setValue] = useState<"a" | "b">("a");
    return (
      <Scope path="/">
        <button data-nav-id="above" data-nav-row="above">
          Above
        </button>
        <Tabs
          id="films"
          label="Films"
          value={value}
          options={[
            { value: "a", label: "First" },
            { value: "b", label: "Second" },
          ]}
          onSelect={setValue}
        />
        <button data-nav-id="below" data-nav-row="below">
          Below
        </button>
      </Scope>
    );
  }

  async function press(key: string) {
    await act(async () => {
      document.activeElement?.dispatchEvent(
        new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    });
  }

  try {
    await act(async () => rootView.render(<Example />));
    await act(async () => root.querySelector<HTMLButtonElement>("#films-tab-a")?.focus());
    await press("ArrowRight");
    expect(document.activeElement?.id).toBe("films-tab-b");
    await press("ArrowDown");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("below");
    await press("ArrowUp");
    expect(document.activeElement?.id).toBe("films-tab-a");
    expect(root.querySelector('[aria-selected="true"]')?.id).toBe("films-tab-a");
    await press("ArrowRight");
    await act(async () => root.querySelector<HTMLButtonElement>("#films-tab-b")?.click());
    expect(document.activeElement?.id).toBe("films-tab-b");
    expect(root.querySelector('[aria-selected="true"]')?.id).toBe("films-tab-b");
    await press("ArrowUp");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("above");
    await press("ArrowDown");
    expect(document.activeElement?.id).toBe("films-tab-b");
    expect(root.querySelector('[aria-selected="true"]')?.id).toBe("films-tab-b");
    await press("ArrowLeft");
    expect(document.activeElement?.id).toBe("films-tab-a");
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("native edits, composition, handled and modified keys remain native inside the scope", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () =>
      rootView.render(
        <Scope path="/">
          <input data-nav-id="input" data-nav-row="input" />
          <textarea data-nav-id="textarea" data-nav-row="textarea" />
          <select data-nav-id="select" data-nav-row="select">
            <option>One</option>
          </select>
          <div contentEditable="true" data-nav-id="editor" data-nav-row="editor" />
          <button data-nav-id="button" data-nav-row="button">
            Button
          </button>
        </Scope>,
      ),
    );
    for (const node of root.querySelectorAll<HTMLElement>("[data-nav-id]")) {
      node.focus();
      for (const key of ["Tab", "Enter", " ", "Backspace", "Escape"]) {
        const event = new window.KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
        });
        node.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
      }
      for (const options of [
        { altKey: true },
        { ctrlKey: true },
        { shiftKey: true },
        { metaKey: true },
        { isComposing: true },
      ]) {
        const event = new window.KeyboardEvent("keydown", {
          key: "ArrowUp",
          bubbles: true,
          cancelable: true,
          ...options,
        });
        node.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement === node).toBe(true);
      }
      if (node.tagName !== "BUTTON") {
        for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
          const event = new window.KeyboardEvent("keydown", {
            key,
            bubbles: true,
            cancelable: true,
          });
          node.dispatchEvent(event);
          expect(event.defaultPrevented).toBe(false);
          expect(document.activeElement === node).toBe(true);
        }
      }
      const handled = new window.KeyboardEvent("keydown", {
        key: "ArrowUp",
        bubbles: true,
        cancelable: true,
      });
      handled.preventDefault();
      node.dispatchEvent(handled);
      expect(document.activeElement === node).toBe(true);
    }
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    const event = new window.KeyboardEvent("keydown", {
      key: "ArrowUp",
      bubbles: true,
      cancelable: true,
    });
    outside.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  } finally {
    act(() => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("route memory survives shell focus and restores missing items by next, previous, then content fallback", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  async function show(path: string, items = ["a", "b", "c"]) {
    await act(async () =>
      rootView.render(
        <Scope path={path}>
          <a
            href="/"
            data-nav-id="overview"
            data-nav-row="shell"
            data-nav-shell=""
            data-nav-fallback="shell"
          >
            Overview
          </a>
          {path === "/" ? (
            <section key="overview">
              <input data-nav-id="input" data-nav-row="input" data-nav-fallback="content" />
              {items.map((item) => (
                <button
                  key={item}
                  data-nav-id={JSON.stringify([item, "remove"])}
                  data-nav-row={item}
                  data-nav-item={item}
                  data-nav-action="remove"
                >
                  {item}
                </button>
              ))}
            </section>
          ) : (
            <section key="settings">
              <button data-nav-id="refresh" data-nav-row="refresh" data-nav-fallback="content">
                Refresh
              </button>
            </section>
          )}
        </Scope>,
      ),
    );
  }

  function focus(text: string) {
    [...root.querySelectorAll("button")].find((node) => node.textContent === text)?.focus();
  }

  function history() {
    browser.dispatchEvent(new browser.PopStateEvent("popstate"));
  }

  try {
    await show("/");
    expect(document.activeElement === document.body).toBe(true);
    focus("b");
    root.querySelector("a")?.focus();
    await show("/settings");
    expect(document.activeElement?.textContent).toBe("Overview");
    history();
    await show("/");
    expect(document.activeElement?.textContent).toBe("b");
    await show("/settings");
    expect(document.activeElement?.textContent).toBe("Refresh");
    history();
    await show("/", ["a", "c"]);
    expect(document.activeElement?.textContent).toBe("c");
    await show("/settings");
    history();
    await show("/", ["a"]);
    expect(document.activeElement?.textContent).toBe("a");
    await show("/settings");
    history();
    await show("/", []);
    expect(document.activeElement?.tagName).toBe("INPUT");
    root
      .querySelector("a")
      ?.dispatchEvent(new window.PointerEvent("pointerdown", { bubbles: true }));
    root.querySelector("a")?.focus();
    await show("/settings");
    expect(document.activeElement?.textContent).toBe("Overview");
  } finally {
    act(() => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("a keyboard shell activation after search-only history keeps intentional shell focus", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  async function show(path: string) {
    await act(async () =>
      rootView.render(
        <Scope path={path}>
          <a href="/settings" data-nav-id="settings" data-nav-row="shell" data-nav-shell="">
            Settings
          </a>
          {path === "/" ? (
            <button key="favorite" data-nav-id="favorite" data-nav-row="favorite">
              Favorite
            </button>
          ) : (
            <button
              key="refresh"
              data-nav-id="refresh"
              data-nav-row="refresh"
              data-nav-fallback="content"
            >
              Refresh
            </button>
          )}
        </Scope>,
      ),
    );
  }

  try {
    await show("/");
    root.querySelector("button")?.focus();
    browser.dispatchEvent(new browser.PopStateEvent("popstate"));
    await show("/");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("favorite");
    root.querySelector("a")?.focus();
    root
      .querySelector("a")
      ?.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await show("/settings");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("settings");
  } finally {
    act(() => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("unmount releases the scope's DOM and history subscriptions", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  await act(async () =>
    rootView.render(
      <Scope path="/">
        <button>Control</button>
      </Scope>,
    ),
  );
  const scope = root.firstElementChild;
  if (!scope) throw new Error("Missing scope root");
  const scoped = spyOn(scope, "removeEventListener");
  const documentEvents = spyOn(document, "removeEventListener");
  const history = spyOn(browser, "removeEventListener");
  try {
    await act(async () => rootView.unmount());
    expect(scoped.mock.calls.map(([name]) => name)).toEqual([
      "focusin",
      "pointerdown",
      "click",
      "click",
    ]);
    expect(documentEvents.mock.calls.map(([name]) => name)).toEqual([
      "keydown",
      "keydown",
      "pointerdown",
      "pointermove",
      "click",
      "wheel",
      "webOSRelaunch",
    ]);
    expect(history.mock.calls.map(([name]) => name)).toEqual(["popstate"]);
  } finally {
    scoped.mockRestore();
    documentEvents.mockRestore();
    history.mockRestore();
    await browser.happyDOM.close();
  }
});
