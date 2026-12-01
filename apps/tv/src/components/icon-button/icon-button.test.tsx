import "../../testing/dom";
import { act, createRef } from "react";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { IconButton } from "./icon-button";

const browser = new Window();
Object.assign(globalThis, { document: browser.document, window: browser });
const root = document.createElement("div");
let rootView: ReturnType<typeof createRoot>;
document.body.append(root);
beforeEach(() => {
  rootView = createRoot(root);
});
afterEach(() => act(() => rootView.unmount()));

test("IconButton exposes its label and native button while hiding the caller's decorative icon", () => {
  const ref = createRef<HTMLButtonElement>();
  let target: HTMLButtonElement | undefined;
  act(() =>
    rootView.render(
      <IconButton
        label="Refresh status"
        icon={
          <svg>
            <title>Decorative refresh</title>
            <path d="M2 2h4" />
          </svg>
        }
        ref={ref}
        onClick={(event) => {
          target = event.currentTarget;
        }}
      />,
    ),
  );
  const button = root.querySelector("button");
  expect(button?.type).toBe("button");
  expect(button?.getAttribute("aria-label")).toBe("Refresh status");
  expect(button?.classList.contains("rounded-[var(--radius-control)]")).toBe(true);
  expect(button?.textContent).toContain("Refresh status");
  expect(button?.querySelector('[aria-hidden="true"] svg title')?.textContent).toBe(
    "Decorative refresh",
  );
  expect(ref.current === button).toBe(true);
  button?.click();
  expect(target === button).toBe(true);
});

test("IconButton retains its label and cannot activate when disabled or busy", () => {
  let clicks = 0;
  for (const props of [
    { disabled: true },
    { "aria-busy": true },
    { "aria-busy": "true" as const },
  ]) {
    act(() =>
      rootView.render(
        <IconButton
          {...props}
          label="Refresh status"
          icon={<svg />}
          onClick={() => {
            clicks += 1;
          }}
        />,
      ),
    );
    const button = root.querySelector("button");
    expect(button?.disabled).toBe(true);
    expect(button?.getAttribute("aria-label")).toBe("Refresh status");
    expect(button?.textContent).toBe("Refresh status");
    button?.click();
  }
  expect(clicks).toBe(0);
});

test("IconButton composes Button variants and native attributes without owning busy policy", () => {
  for (const busy of [false, "false"] as const) {
    act(() =>
      rootView.render(
        <IconButton
          label="Read again"
          icon={<svg />}
          variant="secondary"
          type="submit"
          className="mt-4"
          aria-busy={busy}
        />,
      ),
    );
    const button = root.querySelector("button");
    expect(button?.disabled).toBe(false);
    expect(button?.getAttribute("aria-busy")).toBe(String(busy));
    expect(button?.type).toBe("submit");
    expect(button?.classList.contains("bg-[var(--color-panel)]")).toBe(true);
    expect(button?.classList.contains("mt-4")).toBe(true);
    expect(button?.textContent).toBe("Read again");
  }
});
