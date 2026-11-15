import { expect, test } from "bun:test";
import { verifiedBrowserCommand } from "./browser-policy";

function browserCommandOutcome(value: unknown) {
  try {
    return { kind: "accepted", command: verifiedBrowserCommand(value) };
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.name !== "Error" ||
      error.message !== "Browser security bypass is not allowed"
    )
      throw error;
    return { kind: "security-denied" };
  }
}

test("browser command evidence accepts automation but rejects each security bypass", () => {
  const command = { arguments: ["chromium", "--enable-automation", "--headless=new"] };
  expect(browserCommandOutcome(command)).toEqual({ kind: "accepted", command });
  expect(browserCommandOutcome({ arguments: [] })).toEqual({
    kind: "accepted",
    command: { arguments: [] },
  });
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
