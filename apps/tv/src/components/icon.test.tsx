import { expect, test } from "bun:test";
import { render } from "preact-render-to-string";
import { Icon } from "./icon";

test("the shared icon renders a decorative Lucide glyph with consistent sizing and stroke", () => {
  const markup = render(<Icon name="home" />);
  expect(markup).toContain("lucide");
  expect(markup).toContain('aria-hidden="true"');
  expect(markup).toContain('focusable="false"');
  expect(markup).toContain('stroke-width="1.7"');
  expect(markup).toContain("h-6 w-6");
});
