import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRef, render } from "preact";
import { act } from "preact/test-utils";
import { Form, Field, Input } from "./form";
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

test("fields without hints omit hint content and inputs preserve caller attributes", () => {
  render(
    <Field htmlFor="app" label="App ID">
      <Input id="app" disabled maxLength={256} class="mt-4" />
    </Field>,
    root,
  );
  expect(root.querySelector("#app-hint")).toBeNull();
  expect(root.querySelector("input")?.disabled).toBe(true);
  expect(root.querySelector("input")?.maxLength).toBe(256);
  expect(root.querySelector("input")?.classList.contains("mt-4")).toBe(true);
});
