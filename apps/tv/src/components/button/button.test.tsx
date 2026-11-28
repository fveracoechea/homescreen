import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRef, render } from "preact";
import { Button, ButtonLink } from "./button";

const browser = new Window();
Object.assign(globalThis, { document: browser.document, window: browser });
const root = document.createElement("div");
document.body.append(root);
afterEach(() => render(null, root));

test("Button forwards its name, DOM reference and click event without submitting a form", () => {
  const ref = createRef<HTMLButtonElement>();
  let target: HTMLButtonElement | undefined;
  render(
    <Button
      ref={ref}
      onClick={(event) => {
        target = event.currentTarget;
      }}
    >
      Open settings
    </Button>,
    root,
  );
  const button = root.querySelector("button");
  expect(button?.textContent).toBe("Open settings");
  expect(button?.type).toBe("button");
  expect(ref.current === button).toBe(true);
  expect(button?.classList.contains("bg-[var(--color-text)]")).toBe(true);
  button?.click();
  expect(target === button).toBe(true);
});

test("disabled and busy buttons retain their accessible name and cannot activate", () => {
  let clicks = 0;
  for (const props of [
    { disabled: true },
    { "aria-busy": true },
    { "aria-busy": "true" as const },
  ]) {
    render(
      <Button
        {...props}
        onClick={() => {
          clicks += 1;
        }}
      >
        Refresh status
      </Button>,
      root,
    );
    const button = root.querySelector("button");
    expect(button?.disabled).toBe(true);
    expect(button?.textContent).toBe("Refresh status");
    button?.click();
  }
  expect(clicks).toBe(0);
});

test("busy feedback is forwarded and false busy states remain operable", () => {
  for (const busy of [true, "true", false, "false"] as const) {
    render(<Button aria-busy={busy}>Refresh</Button>, root);
    expect(root.querySelector("button")?.getAttribute("aria-busy")).toBe(String(busy));
    expect(root.querySelector("button")?.disabled).toBe(busy === true || busy === "true");
  }
});

test("native attributes and typed variants compose without losing caller content", () => {
  render(
    <Button variant="secondary" type="submit" aria-label="Save settings" class="mt-4">
      <span>Save</span>
    </Button>,
    root,
  );
  const button = root.querySelector("button");
  expect(button?.type).toBe("submit");
  expect(button?.getAttribute("aria-label")).toBe("Save settings");
  expect(button?.classList.contains("bg-[var(--color-panel)]")).toBe(true);
  expect(button?.classList.contains("bg-[var(--color-text)]")).toBe(false);
  expect(button?.classList.contains("mt-4")).toBe(true);
  expect(button?.querySelector("span")?.textContent).toBe("Save");
  expect(button?.disabled).toBe(false);
  for (const name of [
    "inline-flex",
    "min-h-[var(--control-size)]",
    "items-center",
    "justify-center",
    "rounded-[var(--radius-control)]",
    "border",
    "px-6",
    "py-3",
    "font-semibold",
    "leading-none",
    "hover:outline",
    "hover:outline-[length:var(--focus-width)]",
    "hover:outline-offset-[var(--focus-offset)]",
    "hover:outline-[var(--color-focus)]",
    "focus-visible:outline",
    "focus-visible:outline-[length:var(--focus-width)]",
    "focus-visible:outline-offset-[var(--focus-offset)]",
    "focus-visible:outline-[var(--color-focus)]",
    "disabled:cursor-not-allowed",
    "disabled:opacity-50",
    "border-transparent",
    "text-[var(--color-text)]",
  ])
    expect(button?.classList.contains(name)).toBe(true);
});

test("button links share the control corner radius", () => {
  render(<ButtonLink href="/settings">Open settings</ButtonLink>, root);
  const link = root.querySelector("a");
  expect(link?.getAttribute("href")).toBe("/settings");
  expect(link?.classList.contains("rounded-[var(--radius-control)]")).toBe(true);
  expect(link?.classList.contains("leading-none")).toBe(true);
});
