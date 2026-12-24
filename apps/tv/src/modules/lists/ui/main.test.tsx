import "../../../testing/dom";
import { expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { Editor } from "./main";

test("clearing the watchlist keeps the example title available to add", async () => {
  const element = document.createElement("div");
  const root = createRoot(element);
  try {
    await act(async () => root.render(<Editor />));
    const clear = [...element.querySelectorAll("button")].find(
      (button) => button.textContent === "Clear watchlist",
    );
    if (!clear) throw new Error("Missing clear watchlist button");
    await act(async () => clear.click());
    expect(element.querySelector("li")).toBeNull();
    expect(element.textContent).toContain("Your watchlist is empty.");
    const add = [...element.querySelectorAll("button")].find(
      (button) => button.textContent === "Add The Matrix",
    );
    if (!add) throw new Error("Missing add example button");
    await act(async () => add.click());
    expect(element.querySelector("li")?.textContent).toContain("The Matrix");
  } finally {
    await act(async () => root.unmount());
  }
});
