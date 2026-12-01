import { afterEach, expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { useLocation } from "preact-iso";
import { FileLocationProvider } from "./file-location";
import { routeHref } from "./file-history";

let context: ReturnType<typeof useLocation> | undefined;
const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
Object.assign(globalThis, {
  document: browser.document,
  window: browser,
  MouseEvent: browser.MouseEvent,
  PopStateEvent: browser.PopStateEvent,
});
const root = document.createElement("div");
document.body.append(root);
afterEach(async () => {
  await act(() => render(null, root));
});

function LocationReadout() {
  const location = useLocation();
  expect(location).toBeDefined();
  context = location;
  return (
    <>
      <output>{location.url}</output>
      <button onClick={() => location.route("/")}>Home</button>
    </>
  );
}

test("an immediate native anchor is intercepted before passive subscriptions install", () => {
  window.history.replaceState(null, "", "file:///desktop/index.html");
  render(
    <FileLocationProvider>
      <LocationReadout />
    </FileLocationProvider>,
    root,
  );
  const anchor = document.createElement("a");
  anchor.href = routeHref("/settings");
  root.append(anchor);
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  anchor.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(window.location.href).toBe("file:///desktop/index.html?route=%2Fsettings");
});

test("logical URLs canonicalize without changing the packaged filename", () => {
  for (const [input, expected] of [
    ["/settings/", "/settings"],
    ["/settings///", "/settings"],
    ["/a/../settings?q=one&q=two", "/settings?q=one&q=two"],
    ["https://outside.invalid", "/invalid"],
    ["//outside.invalid/x", "/invalid"],
    ["//homescreen.invalid/settings", "/invalid"],
    ["/\\outside.invalid", "/invalid"],
    ["/x#fragment", "/invalid"],
    ["/%zz", "/invalid"],
    ["/settings?q=%zz", "/invalid"],
    ["", "/invalid"],
  ]) {
    const destination = new URL(routeHref(input ?? ""));
    expect(destination.pathname).toBe("/desktop/index.html");
    expect(destination.searchParams.get("route")).toBe(expected ?? "");
  }
});

test("file transport supplies the stock location context and keeps the entry filename", async () => {
  window.history.replaceState(null, "", "file:///desktop/index.html?route=%2Fsettings");
  await act(() => {
    render(
      <FileLocationProvider>
        <LocationReadout />
      </FileLocationProvider>,
      root,
    );
  });
  expect(root.querySelector("output")?.textContent).toBe("/settings");
  await act(() => root.querySelector("button")?.click());
  expect(root.querySelector("output")?.textContent).toBe("/");
  expect(window.location.href).toBe("file:///desktop/index.html");
  expect(routeHref("/settings")).toBe("file:///desktop/index.html?route=%2Fsettings");
});

test("push, replace, search and popstate use one location source without redundant history", async () => {
  window.history.replaceState({ retained: true }, "", "file:///desktop/index.html");
  await act(() => {
    render(
      <FileLocationProvider>
        <LocationReadout />
      </FileLocationProvider>,
      root,
    );
  });
  const before = window.history.length;
  await act(() => {
    context?.route("/");
  });
  expect(window.history.length).toBe(before);
  await act(() => {
    context?.route("/settings?q=one", true);
  });
  expect(window.history.length).toBe(before);
  expect(context?.path).toBe("/settings");
  expect(context?.query).toEqual({ q: "one" });
  expect(window.history.state).toEqual({ retained: true });
  await act(() => {
    context?.route("/settings?q=two");
  });
  expect(window.history.length).toBe(before + 1);
  expect(context?.query).toEqual({ q: "two" });
  window.history.replaceState(null, "", "file:///desktop/index.html");
  await act(() => {
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(root.querySelector("output")?.textContent).toBe("/");
});

test("a parent render reads the current browser location instead of a mirrored previous URL", async () => {
  window.history.replaceState(null, "", "file:///desktop/index.html");
  await act(() => {
    render(
      <FileLocationProvider>
        <LocationReadout />
      </FileLocationProvider>,
      root,
    );
  });
  window.history.replaceState(
    null,
    "",
    "file:///desktop/index.html?route=%2Fsettings%3Fq%3Dlatest",
  );
  await act(() => {
    render(
      <FileLocationProvider>
        <LocationReadout />
        <span>Parent updated</span>
      </FileLocationProvider>,
      root,
    );
  });
  expect(root.querySelector("output")?.textContent).toBe("/settings?q=latest");
  expect(context?.query).toEqual({ q: "latest" });
});

test("duplicate physical routes are invalid and startup replaces instead of pushing", () => {
  window.history.replaceState(
    null,
    "",
    "file:///desktop/index.html?route=%2Fsettings&route=%2F#note",
  );
  const length = window.history.length;
  render(
    <FileLocationProvider>
      <LocationReadout />
    </FileLocationProvider>,
    root,
  );
  expect(root.querySelector("output")?.textContent).toBe("/invalid");
  expect(window.location.href).toBe("file:///desktop/index.html?route=%2Finvalid#note");
  expect(window.history.length).toBe(length);
});

test("only plain same-entry links are intercepted and subscriptions stop after unmount", async () => {
  window.history.replaceState(null, "", "file:///desktop/index.html");
  await act(() => {
    render(
      <FileLocationProvider>
        <LocationReadout />
      </FileLocationProvider>,
      root,
    );
  });
  let intercepted = false;
  function preventNativeNavigation(event: MouseEvent) {
    intercepted = event.defaultPrevented;
    event.preventDefault();
  }

  window.addEventListener("click", preventNativeNavigation);
  const anchor = document.createElement("a");
  root.append(anchor);
  for (const options of [
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
    { shiftKey: true },
    { button: 1 },
    { button: 2 },
  ]) {
    anchor.href = routeHref("/settings");
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, ...options });
    anchor.dispatchEvent(event);
    expect(intercepted).toBe(false);
  }
  for (const href of [
    "https://outside.invalid/",
    "data:/desktop/index.html",
    "file://otherhost/desktop/index.html",
    "file:///desktop/other.html?route=/settings",
    "file:///desktop/index.html#note",
    "file:///desktop/index.html?unrelated=yes",
  ]) {
    anchor.href = href;
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    anchor.dispatchEvent(event);
    expect(intercepted).toBe(false);
  }
  anchor.href = routeHref("/settings");
  for (const attributes of [{ download: "" }, { target: "_blank" }, { target: "self" }]) {
    for (const [name, value] of Object.entries(attributes)) anchor.setAttribute(name, value);
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    anchor.dispatchEvent(event);
    expect(intercepted).toBe(false);
    anchor.removeAttribute("download");
    anchor.removeAttribute("target");
  }
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  await act(() => {
    anchor.dispatchEvent(event);
  });
  expect(event.defaultPrevented).toBe(true);
  expect(intercepted).toBe(true);
  expect(root.querySelector("output")?.textContent).toBe("/settings");
  await act(() => render(null, root));
  window.removeEventListener("click", preventNativeNavigation);
  document.body.append(anchor);
  const after = new MouseEvent("click", { bubbles: true, cancelable: true });
  anchor.dispatchEvent(after);
  expect(after.defaultPrevented).toBe(false);
  anchor.remove();
});

test("the public history operations call the browser and unsubscribe every listener", async () => {
  window.history.replaceState(null, "", "file:///desktop/index.html");
  const back = spyOn(window.history, "back").mockImplementation(() => {});
  const forward = spyOn(window.history, "forward").mockImplementation(() => {});
  const add = spyOn(window, "addEventListener");
  const remove = spyOn(window, "removeEventListener");
  try {
    await act(() => {
      render(
        <FileLocationProvider>
          <LocationReadout />
        </FileLocationProvider>,
        root,
      );
    });
    expect(add.mock.calls.map(([event]) => event).sort()).toEqual([
      "click",
      "homescreen:route",
      "popstate",
    ]);
    context?.back();
    context?.forward();
    expect(back).toHaveBeenCalledTimes(1);
    expect(forward).toHaveBeenCalledTimes(1);
    await act(() => render(null, root));
    for (const [event, listener] of add.mock.calls)
      expect(
        remove.mock.calls.some(
          ([removedEvent, removedListener]) =>
            removedEvent === event && removedListener === listener,
        ),
      ).toBe(true);
  } finally {
    back.mockRestore();
    forward.mockRestore();
    add.mockRestore();
    remove.mockRestore();
  }
});

test("self links share canonical home and reject duplicate logical route parameters", async () => {
  window.history.replaceState(null, "", "file:///desktop/index.html");
  await act(() => {
    render(
      <FileLocationProvider>
        <LocationReadout />
      </FileLocationProvider>,
      root,
    );
  });
  const anchor = document.createElement("a");
  anchor.target = "_self";
  document.body.append(anchor);
  try {
    for (const [physical, logical] of [
      ["?route=%2Fsettings&route=%2F", "/invalid"],
      ["?route=", "/"],
      ["?route=%2Fsettings", "/settings"],
      ["", "/"],
    ]) {
      anchor.href = `file:///desktop/index.html${physical}`;
      const event = new MouseEvent("click", { bubbles: true, cancelable: true });
      await act(() => {
        anchor.dispatchEvent(event);
      });
      expect(event.defaultPrevented).toBe(true);
      expect(root.querySelector("output")?.textContent).toBe(logical ?? "");
    }
  } finally {
    anchor.remove();
  }
});
