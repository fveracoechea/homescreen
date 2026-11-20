import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { Text } from "./typography";

const browser = new Window();
Object.assign(globalThis, { document: browser.document, window: browser });
const root = document.createElement("div");
document.body.append(root);
afterEach(() => render(null, root));

test("typography preserves semantic headings independently of their visual scale", () => {
  render(
    <>
      <Text as="h1" size="title" id="home">
        My home
      </Text>
      <Text as="h2" size="heading">
        Films
      </Text>
      <Text as="h3" size="body">
        Arrival
      </Text>
    </>,
    root,
  );
  expect(root.querySelector("h1")?.textContent).toBe("My home");
  expect(root.querySelector("h1")?.id).toBe("home");
  expect(root.querySelector("h1")?.classList.contains("leading-[1.15]")).toBe(true);
  expect(root.querySelector("h2")?.textContent).toBe("Films");
  expect(root.querySelector("h2")?.classList.contains("leading-tight")).toBe(true);
  expect(root.querySelector("h3")?.textContent).toBe("Arrival");
  expect(root.querySelector("h3")?.classList.contains("text-[length:var(--type-body)]")).toBe(true);
});

test("body defaults and muted captions use shared type and color tokens", () => {
  render(
    <>
      <Text as="p">A local selection.</Text>
      <Text as="span" size="caption" tone="muted">
        2024
      </Text>
    </>,
    root,
  );
  expect(root.querySelector("p")?.textContent).toBe("A local selection.");
  expect(root.querySelector("p")?.classList.contains("text-[length:var(--type-body)]")).toBe(true);
  expect(root.querySelector("p")?.classList.contains("leading-[1.4]")).toBe(true);
  expect(root.querySelector("span")?.classList.contains("text-[var(--color-muted)]")).toBe(true);
  expect(root.querySelector("span")?.classList.contains("leading-[1.35]")).toBe(true);
  expect(root.querySelector("span")?.textContent).toBe("2024");
});

test("card titles and subtitles use smaller scales with tighter line heights", () => {
  render(
    <>
      <Text as="h3" size="cardTitle">
        The Odyssey
      </Text>
      <Text as="p" size="cardSubtitle" tone="muted">
        Movie / 2026
      </Text>
    </>,
    root,
  );
  expect(root.querySelector("h3")?.classList.contains("text-[length:var(--type-card-title)]")).toBe(
    true,
  );
  expect(root.querySelector("h3")?.classList.contains("leading-[1.3]")).toBe(true);
  expect(
    root.querySelector("p")?.classList.contains("text-[length:var(--type-card-subtitle)]"),
  ).toBe(true);
  expect(root.querySelector("p")?.classList.contains("leading-[1.35]")).toBe(true);
});
