import { expect, test } from "bun:test";
import { createRef, render } from "preact";
import { Window } from "happy-dom";
import { Carousel, CarouselItem } from "./carousel";

test("a carousel composes a labelled native list with snapping items and caller classes", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  try {
    render(
      <Carousel aria-label="Cast" class="gap-8" id="cast">
        <CarouselItem class="w-48">
          <button type="button">A person</button>
        </CarouselItem>
        <CarouselItem>
          <a href="#film">A film</a>
        </CarouselItem>
      </Carousel>,
      root,
    );
    const list = root.querySelector("ol");
    if (!list) throw new Error("Missing carousel list");
    expect(list.getAttribute("aria-label")).toBe("Cast");
    expect(list.id).toBe("cast");
    expect(list.classList.contains("overflow-x-auto")).toBe(true);
    expect(list.classList.contains("snap-x")).toBe(true);
    expect(list.classList.contains("snap-mandatory")).toBe(true);
    expect(list.classList.contains("gap-8")).toBe(true);
    expect(list.classList.contains("py-6")).toBe(true);
    expect(root.querySelectorAll("ol > li")).toHaveLength(2);
    expect(root.querySelectorAll(".overflow-x-auto")).toHaveLength(1);
    expect(list.classList.contains("[scrollbar-width:none]")).toBe(true);
    const thumb = root.querySelector('[aria-hidden="true"]');
    if (!thumb) throw new Error("Missing scroll thumb");
    expect(thumb.classList.contains("pointer-events-none")).toBe(true);
    expect(thumb.classList.contains("bottom-0")).toBe(true);
    expect(thumb.classList.contains("top-0")).toBe(false);
    expect(thumb.classList.contains("group-focus-within:opacity-100")).toBe(true);
    expect(root.querySelector("li")?.classList.contains("snap-start")).toBe(true);
    expect(root.querySelector("li")?.classList.contains("shrink-0")).toBe(true);
    expect(root.querySelector("li")?.classList.contains("w-48")).toBe(true);
    expect(root.querySelector("button")?.textContent).toBe("A person");
    expect(root.querySelector("a")?.getAttribute("href")).toBe("#film");
  } finally {
    render(null, root);
  }
});

test("the thumb follows native scroll geometry without changing the scroll position", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const ref = createRef<HTMLOListElement>();
  document.body.append(root);
  try {
    render(
      <Carousel ref={ref} aria-label="Native rail">
        <CarouselItem>First</CarouselItem>
        <CarouselItem>Second</CarouselItem>
      </Carousel>,
      root,
    );
    const rail = ref.current;
    const container = rail?.parentElement;
    const thumb = container?.querySelector<HTMLElement>('[aria-hidden="true"]');
    if (!rail || !container || !thumb) throw new Error("Missing carousel elements");
    Object.defineProperties(rail, {
      clientWidth: { value: 400 },
      scrollWidth: { value: 1600, configurable: true },
    });
    Object.defineProperty(container, "clientWidth", { value: 400 });
    rail.scrollLeft = 600;
    rail.dispatchEvent(new window.Event("scroll"));
    expect(thumb.style.width).toBe("100px");
    expect(thumb.style.transform).toBe("translateX(150px)");
    expect(thumb.hidden).toBe(false);
    expect(rail.scrollLeft).toBe(600);
    rail.scrollLeft = 1800;
    rail.dispatchEvent(new window.Event("scroll"));
    expect(thumb.style.transform).toBe("translateX(300px)");
    rail.scrollLeft = -100;
    rail.dispatchEvent(new window.Event("scroll"));
    expect(thumb.style.transform).toBe("translateX(0px)");
    Object.defineProperty(rail, "scrollWidth", { value: 400 });
    rail.dispatchEvent(new window.Event("scroll"));
    expect(thumb.hidden).toBe(true);
    expect(thumb.style.width).toBe("400px");
  } finally {
    render(null, root);
    expect(ref.current).toBeNull();
  }
});
