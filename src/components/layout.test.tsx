import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRef, render } from "preact";
import { Page, Stack, Inline, Rail } from "./layout";

const browser = new Window();
Object.assign(globalThis, { document: browser.document, window: browser });
const root = document.createElement("div");
document.body.append(root);
afterEach(() => render(null, root));

test("layout parts preserve native references, caller content and ordered rail semantics", () => {
  const page = createRef<HTMLDivElement>();
  const stack = createRef<HTMLDivElement>();
  const inline = createRef<HTMLDivElement>();
  const rail = createRef<HTMLOListElement>();
  render(
    <Page ref={page} id="page" class="mt-4">
      <Stack ref={stack} space="section">
        <Inline ref={inline}>
          <p>A local selection.</p>
        </Inline>
        <Rail ref={rail} aria-label="Films">
          <li>Arrival</li>
        </Rail>
      </Stack>
    </Page>,
    root,
  );
  expect(page.current === root.querySelector("#page")).toBe(true);
  expect(page.current?.classList.contains("mt-4")).toBe(true);
  expect(stack.current === page.current?.firstElementChild).toBe(true);
  expect(inline.current === stack.current?.firstElementChild).toBe(true);
  expect(root.querySelector("p")?.textContent).toBe("A local selection.");
  expect(rail.current === root.querySelector("ol")).toBe(true);
  expect(rail.current?.getAttribute("aria-label")).toBe("Films");
  expect(root.querySelector("ol li")?.textContent).toBe("Arrival");
});

test("stack spacing uses the shared tokens and defaults to normal spacing", () => {
  render(<Stack />, root);
  expect(root.firstElementChild?.classList.contains("gap-[var(--space-stack)]")).toBe(true);
  for (const [space, token] of [
    ["tight", "tight"],
    ["section", "section"],
  ] as const) {
    render(<Stack space={space} />, root);
    expect(root.firstElementChild?.classList.contains(`gap-[var(--space-${token})]`)).toBe(true);
  }
});
