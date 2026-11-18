import { expect, test } from "bun:test";
import render from "preact-render-to-string";
import { HomeControl } from "./main";

test("HomeControl exposes honest unconfigured settings without a credential form", () => {
  expect(() => render(<HomeControl.UI.Settings />)).not.toThrow();
  const html = render(<HomeControl.UI.Settings />);
  expect(html).toContain("App server settings");
  expect(html).toContain("Not configured");
  expect(html).toContain("No status has been requested");
  expect(html).toContain("does not connect to Home Assistant or a TV helper");
  expect(html).toContain("setup is not available");
  expect(html).not.toContain("<input");
});
