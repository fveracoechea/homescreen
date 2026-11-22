import { expect, test } from "bun:test";
import { render } from "preact";
import { Window } from "happy-dom";
import { PortraitCard } from "./portrait-card";

test("a static portrait is a readable remote focus target with initials when an image fails", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    render(
      <PortraitCard
        name="Amy Adams"
        description="Louise Banks"
        image="./missing.jpg"
        data-nav-id="cast-1"
        data-nav-row="cast"
      />,
      root,
    );
    const card = root.querySelector("article");
    card?.focus();
    expect(document.activeElement === card).toBe(true);
    expect(card?.getAttribute("aria-label")).toBe("Amy Adams, Louise Banks");
    expect(card?.classList.contains("group")).toBe(true);
    expect(card?.classList.contains("focus-visible:outline-none")).toBe(true);
    const portrait = root.querySelector("article > div");
    expect(portrait?.classList.contains("group-focus-visible:outline")).toBe(true);
    expect(portrait?.classList.contains("group-focus-visible:outline-[var(--color-focus)]")).toBe(
      true,
    );
    expect(root.querySelectorAll("button, a")).toHaveLength(0);
    expect(root.textContent).toContain("AA");
    const image = root.querySelector("img");
    image?.dispatchEvent(new window.Event("error"));
    expect(image?.hidden).toBe(true);
    expect(root.textContent).toContain("Louise Banks");
  } finally {
    render(null, root);
  }
});
