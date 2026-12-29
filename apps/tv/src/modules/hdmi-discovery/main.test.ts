import "../../testing/dom";
import { expect, test } from "bun:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { HdmiDiscovery } from "./main";

function DiscoveryStatus() {
  const { fresh, inputs } = HdmiDiscovery.useSnapshot();
  return createElement(
    "output",
    null,
    `${inputs?.[0]?.label ?? "No input"} (${fresh ? "current" : "stale"})`,
  );
}

test("HDMI discovery keeps the last snapshot visible but stale until the page returns", async () => {
  const container = document.createElement("div");
  const view = createRoot(container);
  try {
    await act(async () => view.render(createElement(DiscoveryStatus)));
    expect(container.textContent).toBe("Game console (current)");

    await act(async () => {
      window.dispatchEvent(new window.Event("pagehide"));
    });
    expect(container.textContent).toBe("Game console (stale)");

    await act(async () => {
      window.dispatchEvent(new window.Event("pageshow"));
    });
    expect(container.textContent).toBe("Game console (current)");
  } finally {
    await act(async () => view.unmount());
  }
});
