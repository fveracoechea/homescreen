import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRef, render } from "preact";
import { Card, CardButton } from "./card";

const browser = new Window();
Object.assign(globalThis, { document: browser.document, window: browser });
const root = document.createElement("div");
document.body.append(root);
afterEach(() => render(null, root));

test("card actions are one native focus target with a forwarded ref and event", () => {
  const ref = createRef<HTMLButtonElement>();
  let target: HTMLButtonElement | undefined;
  render(
    <CardButton
      ref={ref}
      aria-label="Explore Arrival"
      data-nav-id="arrival"
      class="mt-4"
      onClick={(event) => {
        target = event.currentTarget;
      }}
    >
      <span>Arrival</span>
    </CardButton>,
    root,
  );
  ref.current?.click();
  expect(target === ref.current).toBe(true);
  expect(ref.current?.type).toBe("button");
  expect(ref.current?.dataset.navId).toBe("arrival");
  expect(ref.current?.classList.contains("mt-4")).toBe(true);
  expect(root.querySelectorAll("button")).toHaveLength(1);
});

test("content cards preserve caller structure and native attributes without an extra focus target", () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <Card ref={ref} id="film" class="mt-4">
      <h3>Arrival</h3>
      <p>A film for tonight.</p>
    </Card>,
    root,
  );
  expect(ref.current === root.querySelector("#film")).toBe(true);
  expect(ref.current?.classList.contains("mt-4")).toBe(true);
  expect(root.querySelector("h3")?.textContent).toBe("Arrival");
  expect(root.querySelectorAll("button, [tabindex]")).toHaveLength(0);
});
