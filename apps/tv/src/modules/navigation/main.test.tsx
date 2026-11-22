import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Navigation } from "./main";
import { Carousel, CarouselItem } from "../../components/carousel/carousel";

test("the public scope moves actual focus across semantic rows without wrapping", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() =>
      render(
        <Navigation.UI.Scope path="/">
          <button data-nav-id="one" data-nav-row="shell" data-nav-action="one">
            One
          </button>
          <button data-nav-id="two" data-nav-row="shell" data-nav-action="two">
            Two
          </button>
          <button data-nav-id="three" data-nav-row="item" data-nav-action="two">
            Three
          </button>
        </Navigation.UI.Scope>,
        root,
      ),
    );
    const controls = root.querySelectorAll("button");
    controls[0]?.focus();
    function press(key: string) {
      const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      document.activeElement?.dispatchEvent(event);
      return event.defaultPrevented;
    }

    expect(press("ArrowLeft")).toBe(true);
    expect(document.activeElement === controls[0]).toBe(true);
    expect(press("ArrowRight")).toBe(true);
    expect(document.activeElement === controls[1]).toBe(true);
    expect(press("ArrowRight")).toBe(true);
    expect(document.activeElement === controls[1]).toBe(true);
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement === controls[2]).toBe(true);
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement === controls[2]).toBe(true);
    expect(press("Tab")).toBe(false);
  } finally {
    render(null, root);
    await browser.happyDOM.close();
  }
});

test.each([
  { key: "ArrowLeft", start: "first", end: "last" },
  { key: "ArrowRight", start: "last", end: "first" },
])("carousel $key wraps focus to the opposite eligible item", async ({ key, start, end }) => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() =>
      render(
        <Navigation.UI.Scope path="/">
          <Carousel aria-label="Titles">
            {["first", "last", "disabled"].map((id) => (
              <CarouselItem key={id}>
                <button
                  data-nav-id={id}
                  data-nav-row="titles"
                  data-nav-action="details"
                  disabled={id === "disabled"}
                >
                  {id}
                </button>
              </CarouselItem>
            ))}
          </Carousel>
        </Navigation.UI.Scope>,
        root,
      ),
    );
    root.querySelector<HTMLButtonElement>(`[data-nav-id="${start}"]`)?.focus();
    const event = new window.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
    });
    document.activeElement?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe(end);
  } finally {
    render(null, root);
    await browser.happyDOM.close();
  }
});
