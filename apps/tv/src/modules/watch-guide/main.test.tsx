import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { WatchGuide } from "./main";

test("the watch guide shows only the availability groups present for the title", () => {
  const markup = renderToStaticMarkup(
    <WatchGuide.UI.Options
      availability={{
        link: "https://example.test",
        flatrate: [],
        buy: [],
        free: [],
        ads: [],
        rent: [{ id: 3, name: "Rental provider", logo: null }],
      }}
    />,
  );
  expect(markup).toContain('aria-label="Rental provider"');
  expect(markup).not.toContain('id="watch-flatrate"');
  expect(markup).not.toContain('href="https://example.test"');
});
