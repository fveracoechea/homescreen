import { expect, test } from "bun:test";
import { render } from "preact-render-to-string";
import { ClapperboardIcon } from "lucide-preact";
import { EmptyState } from "./empty-state";

test("an empty state pairs a decorative icon with a heading and explanation", () => {
  const markup = render(
    <EmptyState
      icon={<ClapperboardIcon />}
      title="No videos yet"
      description="No official YouTube trailers available."
    />,
  );
  expect(markup).toContain("<h3");
  expect(markup).toContain("No videos yet");
  expect(markup).toContain("No official YouTube trailers available.");
  expect(markup).toContain('aria-hidden="true"');
  expect(markup).toContain("<svg");
  expect(markup).not.toContain("<button");
  expect(markup).not.toContain('role="alert"');
});
