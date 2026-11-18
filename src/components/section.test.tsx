import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRef, render } from "preact";
import { Section } from "./section";
import { Button } from "./button";
import { Text } from "./typography";

const browser = new Window();
Object.assign(globalThis, { document: browser.document, window: browser });
const root = document.createElement("div");
document.body.append(root);
afterEach(() => render(null, root));

test("a named section preserves its outline, native reference, action slot and caller content", () => {
  const section = createRef<HTMLElement>();
  render(
    <Section
      ref={section}
      title="Films"
      headingId="films"
      class="mt-4"
      actions={<Button>Browse films</Button>}
    >
      <Text as="h3" size="body">
        Arrival
      </Text>
    </Section>,
    root,
  );
  expect(section.current === root.querySelector("section")).toBe(true);
  expect(section.current?.getAttribute("aria-labelledby")).toBe("films");
  expect(section.current?.classList.contains("mt-4")).toBe(true);
  expect(root.querySelector("h2")?.id).toBe("films");
  expect(root.querySelector("h2")?.textContent).toBe("Films");
  expect(root.querySelector("h3")?.textContent).toBe("Arrival");
  expect(root.querySelector("button")?.textContent).toBe("Browse films");
});

test("sections without actions still expose their heading and content", () => {
  render(
    <Section title="Apps" headingId="apps">
      <p>Netflix</p>
    </Section>,
    root,
  );
  expect(root.querySelector("h2")?.textContent).toBe("Apps");
  expect(root.querySelector("p")?.textContent).toBe("Netflix");
  expect(root.querySelector("button")).toBeNull();
});
