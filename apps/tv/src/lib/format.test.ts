import { expect, test } from "bun:test";
import { formatDate, formatLanguage, formatUsd } from "./format";

test("calendar dates use locale-aware month names without moving the release day", () => {
  const previous = process.env.TZ;
  process.env.TZ = "America/Los_Angeles";
  try {
    const date = formatDate("2024-02-27", "en-US");
    expect(date).toContain("February");
    expect(date).toContain("27");
    expect(date).toContain("2024");
    expect(date).not.toContain("26");
    const spanish = formatDate("2024-02-27", "es-ES");
    expect(spanish).toContain("febrero");
    expect(spanish).toContain("27");
    expect(formatDate("2024-02-29", "en-US")).toContain("29");
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("missing and invalid dates do not display invalid values or roll into another month", () => {
  for (const date of [null, undefined, "", "unknown", "2023-02-29", "2024-02-30", "2024-13-01"]) {
    expect(formatDate(date, "en-US")).toBe("Not listed");
  }
});

test("budgets use the locale's currency formatting with explicit US dollars", () => {
  expect(formatUsd(200000000, "en-US")).toBe("$200,000,000");
  expect(formatUsd(200000000, "de-DE")).toContain("200.000.000");
  expect(formatUsd(200000000, "de-DE")).toContain("$");
  for (const amount of [null, undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(formatUsd(amount)).toBe("Not listed");
  }
});

test("original language codes use Intl display names rather than spoken-language guesses", () => {
  expect(formatLanguage("en", "en-US")).toBe("English");
  expect(formatLanguage("fr", "en-US")).toBe("French");
  expect(formatLanguage("fr", "es-ES").toLowerCase()).toBe("francés");
  for (const code of [null, undefined, "", "not a language", "zz"]) {
    expect(formatLanguage(code, "en-US")).toBe("Not listed");
  }
});
