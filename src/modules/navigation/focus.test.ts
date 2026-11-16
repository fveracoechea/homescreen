import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { eligible, ownFocus } from "./focus";

test("eligibility rejects detached, disabled, busy, inert and hidden ancestors without rectangles", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML = "<div><button>Control</button></div>";
  const node = root.querySelector("button");
  const parent = node?.parentElement;
  if (!node || !parent) throw new Error("Missing control");
  const rect = spyOn(node, "getBoundingClientRect");
  try {
    expect(eligible(node, root)).toBe(true);
    for (const [attribute, value] of [
      ["hidden", ""],
      ["inert", ""],
      ["aria-disabled", "true"],
      ["aria-busy", "true"],
      ["style", "display:none"],
      ["style", "visibility:hidden"],
      ["style", "visibility:collapse"],
    ] satisfies [string, string][]) {
      parent.setAttribute(attribute, value);
      expect(eligible(node, root)).toBe(false);
      parent.removeAttribute(attribute);
    }
    node.disabled = true;
    expect(eligible(node, root)).toBe(false);
    node.disabled = false;
    parent.remove();
    expect(eligible(node, root)).toBe(false);
    expect(rect).not.toHaveBeenCalled();
  } finally {
    rect.mockRestore();
    await browser.happyDOM.close();
  }
});

test("owned repeated keys move once, scroll nearest, and dispose all listeners", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML =
    '<button data-nav-id="a" data-nav-row="a">A</button><button data-nav-id="b" data-nav-row="b">B</button><button data-nav-id="c" data-nav-row="c">C</button>';
  const [a, b, c] = root.querySelectorAll("button");
  if (!a || !b || !c) throw new Error("Missing controls");
  const scroll = spyOn(b, "scrollIntoView");
  const remove = spyOn(root, "removeEventListener");
  const removeWindow = spyOn(browser, "removeEventListener");
  const owner = ownFocus(root);
  try {
    owner.route("/");
    a.focus();
    a.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: "ArrowDown",
        repeat: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(document.activeElement === b).toBe(true);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledWith({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
    b.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: "ArrowDown",
        repeat: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(document.activeElement === c).toBe(true);
    owner.dispose();
    expect(remove.mock.calls.map(([name]) => name)).toEqual(["keydown", "focusin", "pointerdown"]);
    expect(removeWindow.mock.calls.map(([name]) => name)).toEqual(["popstate"]);
    c.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(document.activeElement === c).toBe(true);
  } finally {
    scroll.mockRestore();
    remove.mockRestore();
    removeWindow.mockRestore();
    await browser.happyDOM.close();
  }
});

test("DOM history keeps content separate from shell targets and resolves surviving neighbors", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  const shell = document.createElement("a");
  shell.href = "/";
  Object.assign(shell.dataset, {
    navId: "overview",
    navRow: "shell",
    navShell: "",
    navFallback: "shell",
  });
  const content = document.createElement("main");
  root.append(shell, content);
  const owner = ownFocus(root);
  function route(path: string, items = ["a", "b", "c"]) {
    content.replaceChildren();
    if (path === "/") {
      const input = document.createElement("input");
      Object.assign(input.dataset, { navId: "input", navRow: "input", navFallback: "content" });
      content.append(input);
      for (const item of items) {
        const button = document.createElement("button");
        button.textContent = item;
        Object.assign(button.dataset, {
          navId: item,
          navRow: item,
          navItem: item,
          navAction: "remove",
        });
        content.append(button);
      }
    } else if (path === "/settings") {
      content.innerHTML =
        '<button data-nav-id="refresh" data-nav-row="refresh" data-nav-fallback="content">Refresh</button>';
    }
    owner.route(path);
  }
  function history() {
    browser.dispatchEvent(new browser.PopStateEvent("popstate"));
  }
  function current() {
    return document.activeElement?.getAttribute("data-nav-id");
  }
  try {
    route("/");
    expect(document.activeElement === document.body).toBe(true);
    content.querySelectorAll("button")[1]?.focus();
    shell.focus();
    route("/settings");
    expect(current()).toBe("overview");
    history();
    route("/");
    expect(current()).toBe("b");
    route("/settings");
    expect(current()).toBe("refresh");
    history();
    route("/", ["a", "c"]);
    expect(current()).toBe("c");
    route("/settings");
    history();
    route("/", ["a"]);
    expect(current()).toBe("a");
    route("/settings");
    history();
    route("/", []);
    expect(current()).toBe("input");
    shell.dispatchEvent(new window.PointerEvent("pointerdown", { bubbles: true }));
    shell.focus();
    route("/settings");
    expect(current()).toBe("overview");
    owner.route("/settings");
    expect(current()).toBe("overview");
    history();
    route("/unknown");
    expect(current()).toBe("overview");
    history();
    route("/", ["a", "b", "c"]);
    content.querySelectorAll("button")[2]?.focus();
    route("/settings");
    history();
    route("/", ["a", "b"]);
    expect(current()).toBe("b");
    document.activeElement?.dispatchEvent(
      new window.PointerEvent("pointerdown", { bubbles: true }),
    );
    route("/settings");
    expect(document.activeElement === document.body).toBe(true);
  } finally {
    owner.dispose();
    await browser.happyDOM.close();
  }
});

test("the DOM owner traverses horizontal actions and up rows and prevents only owned edges", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML =
    '<button data-nav-id="a" data-nav-row="first" data-nav-action="earlier">A</button><button data-nav-id="b" data-nav-row="first" data-nav-action="remove">B</button><button data-nav-id="c" data-nav-row="second" data-nav-action="remove">C</button>';
  const [a, b, c] = root.querySelectorAll("button");
  if (!a || !b || !c) throw new Error("Missing controls");
  const focus = spyOn(b, "focus");
  const owner = ownFocus(root);
  function press(key: string) {
    const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
  }
  try {
    owner.route("/");
    a.focus();
    expect(press("ArrowLeft")).toBe(true);
    expect(document.activeElement === a).toBe(true);
    expect(press("ArrowRight")).toBe(true);
    expect(document.activeElement === b).toBe(true);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement === c).toBe(true);
    expect(press("ArrowUp")).toBe(true);
    expect(document.activeElement === b).toBe(true);
    expect(press("ArrowLeft")).toBe(true);
    expect(document.activeElement === a).toBe(true);
    expect(press("ArrowUp")).toBe(true);
    expect(document.activeElement === a).toBe(true);
  } finally {
    owner.dispose();
    focus.mockRestore();
    await browser.happyDOM.close();
  }
});

test("new keyboard input supersedes pending search-only history restoration", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML =
    '<a href="/settings" data-nav-id="settings" data-nav-row="shell" data-nav-shell="">Settings</a><button data-nav-id="refresh" data-nav-row="refresh" data-nav-fallback="content">Refresh</button>';
  const shell = root.querySelector("a");
  if (!shell) throw new Error("Missing shell link");
  const owner = ownFocus(root);
  try {
    owner.route("/");
    browser.dispatchEvent(new browser.PopStateEvent("popstate"));
    shell.focus();
    shell.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    owner.route("/settings");
    expect(document.activeElement === shell).toBe(true);
  } finally {
    owner.dispose();
    await browser.happyDOM.close();
  }
});

test("DOM event ownership preserves native edits, handled keys and modifiers and skips changed availability", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML =
    '<button data-nav-id="a" data-nav-row="a">A</button><input data-nav-id="input" data-nav-row="input"><button data-nav-id="b" data-nav-row="b">B</button><button>Unregistered</button>';
  const buttons = root.querySelectorAll("button");
  const [a, b, unregistered] = buttons;
  const input = root.querySelector("input");
  if (!a || !b || !input || !unregistered) throw new Error("Missing controls");
  const owner = ownFocus(root);
  function press(key: string, options: KeyboardEventInit = {}) {
    const event = new window.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...options,
    });
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
  }
  try {
    owner.route("/");
    a.focus();
    for (const options of [
      { altKey: true },
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { isComposing: true },
    ]) {
      expect(press("ArrowDown", options)).toBe(false);
      expect(document.activeElement === a).toBe(true);
    }
    const handled = new window.KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    handled.preventDefault();
    a.dispatchEvent(handled);
    expect(document.activeElement === a).toBe(true);
    for (const key of ["Tab", "Enter", " ", "Backspace", "Escape"]) expect(press(key)).toBe(false);
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement === input).toBe(true);
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])
      expect(press(key)).toBe(false);
    a.focus();
    input.hidden = true;
    b.disabled = true;
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement === a).toBe(true);
    input.remove();
    b.disabled = false;
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement === b).toBe(true);
    unregistered.focus();
    expect(press("ArrowUp")).toBe(false);
  } finally {
    owner.dispose();
    await browser.happyDOM.close();
  }
});
