import { expect, mock, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { eligible, ownFocus } from "./focus";

test("forward pointer navigation resets page scroll without taking focus or resetting Back scroll", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  const scroll = spyOn(browser, "scrollTo");
  const owner = ownFocus(root);
  try {
    owner.route({ path: "/" });
    expect(scroll).not.toHaveBeenCalled();
    root.dispatchEvent(new window.PointerEvent("pointerdown", { bubbles: true }));
    owner.route({ path: "/movies/693134" });
    expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    expect(document.activeElement === document.body).toBe(true);
    scroll.mockClear();
    browser.dispatchEvent(new browser.PopStateEvent("popstate"));
    owner.route({ path: "/" });
    expect(scroll).not.toHaveBeenCalled();
  } finally {
    owner.dispose();
    scroll.mockRestore();
    await browser.happyDOM.close();
  }
});

test("keyboard and programmatic page changes reset instantly but category changes keep their scroll", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  const scroll = spyOn(browser, "scrollTo");
  const owner = ownFocus(root);
  try {
    owner.route({ path: "/" });
    for (const path of ["/settings", "/movies/693134", "/movies/1368337", "/"]) {
      scroll.mockClear();
      owner.route({ path });
      expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
      scroll.mockClear();
      owner.route({ path });
      expect(scroll).not.toHaveBeenCalled();
    }
  } finally {
    owner.dispose();
    scroll.mockRestore();
    await browser.happyDOM.close();
  }
});

test("an initial arrow recovers eligible content focus from the document without advancing twice", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML = `
    <button data-nav-id="shell" data-nav-row="shell" data-nav-fallback="shell">Home</button>
    <button hidden data-nav-id="hidden" data-nav-row="hero" data-nav-fallback="content">Hidden</button>
    <button data-nav-id="hero" data-nav-row="hero" data-nav-fallback="content">Explore</button>
    <button data-nav-id="browse" data-nav-row="hero">Browse</button>`;
  const hero = root.querySelector<HTMLButtonElement>('[data-nav-id="hero"]');
  if (!hero) throw new Error("Missing hero control");
  const scroll = spyOn(hero, "scrollIntoView");
  const owner = ownFocus(root);
  try {
    owner.route({ path: "/" });
    for (const key of ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"]) {
      hero.blur();
      expect(document.activeElement === document.body).toBe(true);
      const event = new window.KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      });
      document.body.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement === hero).toBe(true);
    }
    expect(scroll).toHaveBeenCalledTimes(4);
    expect(scroll).toHaveBeenLastCalledWith({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
  } finally {
    owner.dispose();
    scroll.mockRestore();
    await browser.happyDOM.close();
  }
});

test("focusing tabs or cards reveals their section and observes content resizing", async () => {
  const browser = new Window();
  const originalObserver = globalThis.ResizeObserver;
  const observe = mock();
  const disconnect = mock();
  let resize = () => {};
  function observeSection(callback: () => void) {
    resize = callback;
    return { observe, disconnect };
  }

  Object.assign(globalThis, {
    document: browser.document,
    window: browser,
    ResizeObserver: observeSection,
  });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML = `
    <button data-nav-id="movie" data-nav-row="movies">Movie</button>
    <section>
      <button role="tab" data-nav-id="popular" data-nav-row="popular-tabs">Popular</button>
      <div role="tabpanel">
        <button data-nav-id="title" data-nav-row="popular">Title</button>
      </div>
    </section>`;
  const movie = root.querySelector("button");
  const tab = root.querySelector<HTMLButtonElement>('[role="tab"]');
  const title = root.querySelector<HTMLButtonElement>('[data-nav-id="title"]');
  const section = root.querySelector("section");
  if (!movie || !tab || !title || !section) throw new Error("Missing tab section");
  let top = 0;
  const tabBox = spyOn(tab, "getBoundingClientRect").mockImplementation(
    () => new window.DOMRect(0, top, 0, 0),
  );
  const titleBox = spyOn(title, "getBoundingClientRect").mockImplementation(
    () => new window.DOMRect(0, top, 0, 0),
  );
  const scroll = spyOn(section, "scrollIntoView");
  const tabScroll = spyOn(tab, "scrollIntoView");
  const titleScroll = spyOn(title, "scrollIntoView");
  const owner = ownFocus(root);
  try {
    owner.route({ path: "/" });
    movie.focus();
    movie.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(document.activeElement === tab).toBe(true);
    expect(scroll).toHaveBeenCalledWith({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
    expect(tabScroll).not.toHaveBeenCalled();
    expect(observe.mock.calls[0]?.[0] === section).toBe(true);
    scroll.mockClear();
    resize();
    expect(scroll).not.toHaveBeenCalled();
    top = -100;
    resize();
    expect(scroll).toHaveBeenCalledTimes(1);
    tab.blur();
    scroll.mockClear();
    resize();
    expect(scroll).not.toHaveBeenCalled();
    tab.focus();
    scroll.mockClear();
    tab.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(document.activeElement === title).toBe(true);
    expect(titleScroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledTimes(1);
    scroll.mockClear();
    resize();
    expect(scroll).toHaveBeenCalledTimes(1);
    scroll.mockClear();
    title.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(document.activeElement === tab).toBe(true);
    expect(scroll).toHaveBeenCalledTimes(1);
    movie.focus();
    scroll.mockClear();
    resize();
    expect(scroll).not.toHaveBeenCalled();
    tab.focus();
    owner.dispose();
    scroll.mockClear();
    resize();
    expect(scroll).not.toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
  } finally {
    owner.dispose();
    Object.assign(globalThis, { ResizeObserver: originalObserver });
    scroll.mockRestore();
    tabScroll.mockRestore();
    titleScroll.mockRestore();
    tabBox.mockRestore();
    titleBox.mockRestore();
    await browser.happyDOM.close();
  }
});

test("recovery leaves pointer activity, native editing and unregistered controls alone", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML = `
    <button data-nav-id="hero" data-nav-row="hero">Explore</button>
    <input data-nav-id="input" data-nav-row="input">
    <button id="unregistered">Native control</button>`;
  const input = root.querySelector("input");
  const unregistered = root.querySelector<HTMLButtonElement>("#unregistered");
  const outside = document.createElement("input");
  document.body.append(outside);
  if (!input || !unregistered) throw new Error("Missing native controls");
  const owner = ownFocus(root);
  function press(key: string) {
    const event = new window.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
    });
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
  }

  try {
    owner.route({ path: "/" });
    root.dispatchEvent(new window.PointerEvent("pointerdown", { bubbles: true }));
    root.dispatchEvent(new window.PointerEvent("pointermove", { bubbles: true }));
    expect(document.activeElement === document.body).toBe(true);
    expect(press("Enter")).toBe(false);
    expect(document.activeElement === document.body).toBe(true);
    for (const control of [input, outside, unregistered]) {
      control.focus();
      for (const key of ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Enter"]) {
        expect(press(key)).toBe(false);
        expect(document.activeElement === control).toBe(true);
      }
    }
    unregistered.blur();
    expect(press("ArrowRight")).toBe(true);
    expect(document.activeElement === input).toBe(true);
    input.blur();
    root.replaceChildren();
    expect(press("ArrowDown")).toBe(false);
    expect(document.activeElement === document.body).toBe(true);
  } finally {
    owner.dispose();
    await browser.happyDOM.close();
  }
});

test("outside keyboard input does not replace a pending scoped pointer navigation", async () => {
  const browser = new Window();
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  root.innerHTML = '<button data-nav-id="film" data-nav-row="films">Explore film</button>';
  const film = root.querySelector("button");
  const outside = document.createElement("button");
  document.body.append(outside);
  if (!film) throw new Error("Missing film control");
  const owner = ownFocus(root);
  try {
    owner.route({ path: "/" });
    film.focus();
    film.dispatchEvent(new window.PointerEvent("pointerdown", { bubbles: true }));
    outside.focus();
    outside.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    film.remove();
    outside.blur();
    root.innerHTML =
      '<button data-nav-id="refresh" data-nav-row="status" data-nav-fallback="content">Refresh</button>';
    owner.route({ path: "/settings" });
    expect(document.activeElement === document.body).toBe(true);
  } finally {
    owner.dispose();
    await browser.happyDOM.close();
  }
});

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
    expect(eligible({ node, root })).toBe(true);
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
      expect(eligible({ node, root })).toBe(false);
      parent.removeAttribute(attribute);
    }
    node.disabled = true;
    expect(eligible({ node, root })).toBe(false);
    node.disabled = false;
    parent.remove();
    expect(eligible({ node, root })).toBe(false);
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
  const removeDocument = spyOn(document, "removeEventListener");
  const removeWindow = spyOn(browser, "removeEventListener");
  const owner = ownFocus(root);
  try {
    owner.route({ path: "/" });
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
    expect(remove.mock.calls.map(([name]) => name)).toEqual([
      "focusin",
      "pointerdown",
      "click",
      "click",
    ]);
    expect(removeDocument.mock.calls.map(([name]) => name)).toEqual([
      "keydown",
      "keydown",
      "pointerdown",
      "pointermove",
      "click",
      "wheel",
      "webOSRelaunch",
    ]);
    expect(removeWindow.mock.calls.map(([name]) => name)).toEqual(["popstate"]);
    c.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(document.activeElement === c).toBe(true);
  } finally {
    scroll.mockRestore();
    remove.mockRestore();
    removeDocument.mockRestore();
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
    owner.route({ path });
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
    owner.route({ path: "/settings" });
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
    owner.route({ path: "/" });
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
    owner.route({ path: "/" });
    browser.dispatchEvent(new browser.PopStateEvent("popstate"));
    shell.focus();
    shell.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    owner.route({ path: "/settings" });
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
    owner.route({ path: "/" });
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
