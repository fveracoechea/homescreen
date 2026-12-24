import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Account } from "./main";

test("the account surface identifies itself as a local profile preview", () => {
  const markup = renderToStaticMarkup(<Account.UI.Details />);
  expect(markup).toContain('aria-label="Preview profile"');
  expect(markup).toContain("No account connection.");
});
