import "../../testing/dom";
import { act, createRef } from "react";
import { expect, test } from "bun:test";
import { createRoot } from "react-dom/client";
import { Window } from "happy-dom";
import { Carousel, CarouselItem } from "./carousel";

test("a carousel forwards its ref and keeps labelled list semantics and caller classes", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const ref = createRef<HTMLOListElement>();
  try {
    act(() =>
      rootView.render(
        <Carousel ref={ref} aria-label="Cast" className="custom-track" id="cast">
          <CarouselItem className="w-48">
            <button type="button">A person</button>
          </CarouselItem>
          <CarouselItem>
            <a href="#film">A film</a>
          </CarouselItem>
        </Carousel>,
      ),
    );
    const list = root.querySelector("ol");
    if (!list) throw new Error("Missing carousel list");
    expect(list.getAttribute("aria-label")).toBe("Cast");
    expect(list.id).toBe("cast");
    expect(ref.current === list).toBe(true);
    expect(list.classList.contains("custom-track")).toBe(true);
    expect(root.querySelectorAll("ol > li")).toHaveLength(2);
    expect(root.querySelector("li")?.classList.contains("w-48")).toBe(true);
    expect(root.querySelector("button")?.textContent).toBe("A person");
    expect(root.querySelector("a")?.getAttribute("href")).toBe("#film");
  } finally {
    act(() => rootView.unmount());
    expect(ref.current).toBeNull();
  }
});
