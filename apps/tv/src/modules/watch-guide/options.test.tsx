import { expect, test } from "bun:test";
import { render } from "preact";
import { Window } from "happy-dom";
import { Options } from "./options";

test("missing regional listings do not claim worldwide unavailability or invent playback links", () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  try {
    render(<Options availability={null} />, root);
    expect(root.textContent).toContain("No listed options for this region.");
    expect(root.textContent).not.toContain("Check options on TMDB");
    expect(root.querySelectorAll("a")).toHaveLength(0);
    expect(root.textContent).not.toContain("Netflix");
  } finally {
    render(null, root);
  }
});
