import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Lists } from "./main";

test("the watchlist surface explains that preview edits are temporary", () => {
  const markup = renderToStaticMarkup(<Lists.UI.Editor />);
  expect(markup).toContain("Changes last until the page reloads.");
});
