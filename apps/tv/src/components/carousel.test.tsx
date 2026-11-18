import { expect, test } from "bun:test";
import { render } from "preact";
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
    expect(list?.getAttribute("aria-label")).toBe("Cast");
    expect(list?.id).toBe("cast");
    expect(list?.classList.contains("overflow-x-auto")).toBe(true);
    expect(list?.classList.contains("snap-x")).toBe(true);
    expect(list?.classList.contains("snap-mandatory")).toBe(true);
    expect(list?.classList.contains("gap-8")).toBe(true);
    expect(root.querySelectorAll("ol > li")).toHaveLength(2);
    expect(root.querySelector("li")?.classList.contains("snap-start")).toBe(true);
    expect(root.querySelector("li")?.classList.contains("shrink-0")).toBe(true);
    expect(root.querySelector("li")?.classList.contains("w-48")).toBe(true);
    expect(root.querySelector("button")?.textContent).toBe("A person");
    expect(root.querySelector("a")?.getAttribute("href")).toBe("#film");
  } finally {
    render(null, root);
  }
});
