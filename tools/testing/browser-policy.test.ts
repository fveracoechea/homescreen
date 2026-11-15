import { expect, test } from "bun:test";
import { verifiedBrowserCommand } from "./browser-policy";

function accepted(value: unknown) {
  try {
    return verifiedBrowserCommand(value);
  } catch (error) {
    expect(error === undefined).toBe(true);
  }
}

test("browser command evidence accepts automation but rejects each security bypass", () => {
  const command = { arguments: ["chromium", "--enable-automation", "--headless=new"] };
  expect(accepted(command)).toEqual(command);
  expect(accepted({ arguments: [] })).toEqual({ arguments: [] });
  for (const argument of [
    "--ignore-certificate-errors",
    "--ignore-ssl-errors",
    "--disable-web-security",
    "--allow-insecure-localhost",
    "--no-sandbox",
  ]) {
    let failed = false;
    try {
      verifiedBrowserCommand({ arguments: ["chromium", argument] });
    } catch (error) {
      failed = true;
      expect(String(error)).toContain("Browser security bypass is not allowed");
    }
    expect(failed).toBe(true);
  }
});

test("browser command evidence rejects missing or malformed driver output", () => {
  for (const value of [null, {}, { arguments: "chromium" }, { arguments: [1] }]) {
    let failed = false;
    try {
      verifiedBrowserCommand(value);
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  }
});
