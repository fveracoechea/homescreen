import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Editor } from "./editor";

test("local watchlist edits add, remove and clear titles without duplicates", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  function button(text: string) {
    const found = Array.from(root.querySelectorAll("button")).find(
      (node) => node.textContent === text,
    );
    if (!found) throw new Error(`Missing ${text}`);
    return found;
  }

  try {
    await act(() => render(<Editor />, root));
    expect(root.querySelectorAll("li")).toHaveLength(2);
    await act(() => button("Add The Matrix").click());
    expect(root.querySelectorAll("li")).toHaveLength(3);
    expect(button("Add The Matrix").disabled).toBe(true);
    await act(() =>
      root
        .querySelector<HTMLButtonElement>('[aria-label="Remove Arrival from watchlist"]')
        ?.click(),
    );
    expect(root.querySelectorAll("li")).toHaveLength(2);
    await act(() => button("Clear watchlist").click());
    expect(root.textContent).toContain("Your watchlist is empty.");
    expect(button("Clear watchlist").disabled).toBe(true);
    await act(() => button("Add The Matrix").click());
    expect(root.querySelectorAll("li")).toHaveLength(1);
  } finally {
    render(null, root);
    await browser.happyDOM.close();
  }
});
