import "../../../testing/dom";
import { act } from "react";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { Cast } from "../main";

test("the cast rail owns roles, portrait fallback and remote targets", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    act(() =>
      rootView.render(
        <Cast.UI.Rail
          title="Series cast"
          members={[
            { id: 1, name: "Amy Adams", character: "Louise Banks", portrait: "./missing.jpg" },
            { id: 2, name: "Jeremy Renner", character: "", portrait: null },
          ]}
        />,
      ),
    );
    expect(root.querySelector("h2")?.textContent).toBe("Series cast");
    expect(root.querySelectorAll('ol[aria-labelledby="cast-heading"] > li')).toHaveLength(3);
    const roles = root.querySelectorAll<HTMLElement>('article[data-nav-row="cast"]');
    expect(roles).toHaveLength(2);
    expect(roles[0]?.getAttribute("aria-label")).toBe("Amy Adams, Louise Banks");
    expect(roles[1]?.getAttribute("aria-label")).toBe("Jeremy Renner, Role not listed");
    expect(roles[1]?.dataset.navId).toBe("cast-2");
    roles[1]?.focus();
    expect(document.activeElement === roles[1]).toBe(true);
    expect(root.querySelectorAll("article :is(a, button)")).toHaveLength(0);
    expect(roles[1]?.textContent).toContain("JR");
    const image = root.querySelector("img");
    expect(image?.alt).toBe("");
    act(() => {
      image?.dispatchEvent(new window.Event("error"));
    });
    expect(image?.hidden).toBe(true);
    expect(roles[0]?.textContent).toContain("AA");
  } finally {
    act(() => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("an empty cast keeps its heading and explains the missing snapshot credits", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  try {
    act(() => rootView.render(<Cast.UI.Rail members={[]} />));
    expect(root.querySelector("h2")?.textContent).toBe("Cast");
    expect(root.querySelector("h3")?.textContent).toBe("No cast listed");
    expect(root.querySelector("p")?.textContent).toBe(
      "Cast and character details aren't available for this title.",
    );
    expect(root.querySelectorAll('ol, [data-nav-row="cast"]')).toHaveLength(0);
  } finally {
    act(() => rootView.unmount());
    await browser.happyDOM.close();
  }
});
