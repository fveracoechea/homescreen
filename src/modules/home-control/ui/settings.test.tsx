import { expect, test } from "bun:test";
import render from "preact-render-to-string";
import { Settings } from "./settings";

test("the settings section has a visible accessible heading and no action controls", () => {
  const html = render(<Settings />);
  expect(html).toContain('aria-labelledby="settings-title"');
  expect(html).toContain('<h1 id="settings-title">Companion settings</h1>');
  expect(html).toContain("Not configured");
  expect(html).toContain(
    "No status has been requested. This preview does not connect to Home Assistant or a TV helper.",
  );
  expect(html).toContain("Companion setup is not available in this desktop preview.");
  expect(html).not.toContain("<button");
});
