import { expect, test } from "bun:test";
import { render } from "preact-render-to-string";
import { ClapperboardIcon } from "lucide-preact";
import { EmptyState } from "./empty-state";

test("an empty state pairs a muted decorative icon with a small muted heading and no subtitle", () => {
  const markup = render(<EmptyState icon={<ClapperboardIcon />} title="No videos yet" />);
  expect(markup).toContain("<h3");
  expect(markup).toContain("No videos yet");
  expect(markup.match(/text-\[var\(--color-muted\)\]/g)).toHaveLength(2);
  expect(markup).toContain("text-[length:var(--type-body)]");
  expect(markup).not.toContain("text-[length:var(--type-heading)]");
  expect(markup).not.toMatch(/<p(?:\s|>)/);
  expect(markup).toContain('aria-hidden="true"');
  expect(markup).toContain("<svg");
  expect(markup).not.toContain("<button");
  expect(markup).not.toContain('role="alert"');
});
