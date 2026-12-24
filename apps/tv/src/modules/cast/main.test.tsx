import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Cast } from "./main";

test("a TV show can label its cast rail independently of the default title", () => {
  const markup = renderToStaticMarkup(<Cast.UI.Rail title="Series cast" members={[]} />);
  expect(markup).toContain("Series cast");
  expect(markup).toContain("No cast listed");
});
