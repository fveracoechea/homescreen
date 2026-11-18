import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRef, render } from "preact";
import { act } from "preact/test-utils";
import { Card, CardButton } from "./card";
import { Form, Field, Input } from "./form";
import { Page, Stack, Inline, Rail } from "./layout";
import { Section } from "./section";
import { Text } from "./typography";
import { Button } from "./button";

const browser = new Window();
Object.assign(globalThis, { document: browser.document, window: browser });
const root = document.createElement("div");
document.body.append(root);
afterEach(() => render(null, root));

test("form parts preserve native labels, hint relationships, refs and submit events", async () => {
  const ref = createRef<HTMLInputElement>();
  let value = "";
  let submissions = 0;
  await act(() =>
    render(
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          submissions += 1;
        }}
      >
        <Field htmlFor="name" label="Display name" hint="Choose a short name.">
          <Input
            ref={ref}
            id="name"
            aria-describedby="name-hint"
            maxLength={80}
            aria-invalid="true"
            onInput={(event) => {
              value = event.currentTarget.value;
            }}
          />
        </Field>
        <Button type="submit">Save favorite</Button>
      </Form>,
      root,
    ),
  );
  expect(root.querySelector("label")?.htmlFor).toBe("name");
  expect(root.querySelector("#name-hint")?.textContent).toBe("Choose a short name.");
  expect(ref.current === root.querySelector("input")).toBe(true);
  expect(ref.current?.getAttribute("aria-invalid")).toBe("true");
  if (!ref.current) throw new Error("Missing input");
  ref.current.value = "Cinema";
  ref.current.dispatchEvent(new window.Event("input", { bubbles: true }));
  expect(value).toBe("Cinema");
  root.querySelector("button")?.click();
  expect(submissions).toBe(1);
});

test("layout, sections and typography preserve the document outline and caller content", () => {
  const section = createRef<HTMLElement>();
  render(
    <Page>
      <Stack space="section">
        <Text as="h1" size="title">
          My home
        </Text>
        <Section
          ref={section}
          title="Films"
          headingId="films"
          actions={<Button>Browse films</Button>}
        >
          <Inline>
            <Text as="p" tone="muted">
              A local selection.
            </Text>
          </Inline>
          <Rail>
            <li>
              <Card>
                <Text as="h3" size="body">
                  Arrival
                </Text>
              </Card>
            </li>
          </Rail>
        </Section>
      </Stack>
    </Page>,
    root,
  );
  expect(root.querySelector("h1")?.textContent).toBe("My home");
  expect(section.current === root.querySelector("section")).toBe(true);
  expect(section.current?.getAttribute("aria-labelledby")).toBe("films");
  expect(root.querySelector("h2")?.id).toBe("films");
  expect(root.querySelector("ol li h3")?.textContent).toBe("Arrival");
  expect(root.querySelector("button")?.textContent).toBe("Browse films");
});

test("card actions are one native focus target with a forwarded ref and event", () => {
  const ref = createRef<HTMLButtonElement>();
  let target: HTMLButtonElement | undefined;
  render(
    <CardButton
      ref={ref}
      aria-label="Explore Arrival"
      data-nav-id="arrival"
      class="mt-4"
      onClick={(event) => {
        target = event.currentTarget;
      }}
    >
      <span>Arrival</span>
    </CardButton>,
    root,
  );
  ref.current?.click();
  expect(target === ref.current).toBe(true);
  expect(ref.current?.type).toBe("button");
  expect(ref.current?.dataset.navId).toBe("arrival");
  expect(ref.current?.classList.contains("mt-4")).toBe(true);
  expect(root.querySelectorAll("button")).toHaveLength(1);
});
