import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Details } from "./main";

test("the preview profile includes sample recommendations", () => {
  const markup = renderToStaticMarkup(<Details />);
  expect(markup).toContain("Recommended for you");
  expect(markup).toContain("<li>Arrival</li>");
});
