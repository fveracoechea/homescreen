import { afterEach, beforeEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import {
  canonicalizeEntry,
  navigate,
  readLocation,
  routeHref,
  subscribeToHistory,
} from "./file-history";

const entry = "file:///desktop/index.html";
let browser: Window;

beforeEach(() => {
  browser = new Window({ url: entry });
  Object.assign(globalThis, { window: browser });
});

afterEach(async () => {
  await browser.happyDOM.close();
});

test("a detail deep link keeps the packaged filename, logical search and document fragment", () => {
  browser.history.replaceState(
    { retained: true },
    "",
    `${entry}?route=%2Fmovies%2F693134%2F%3FreturnTo%3D%252F%253Fpopular%253Drent#note`,
  );
  const before = browser.history.length;

  expect(readLocation()).toBe("/movies/693134?returnTo=%2F%3Fpopular%3Drent");
  canonicalizeEntry();

  expect(browser.location.href).toBe(
    `${entry}?route=%2Fmovies%2F693134%3FreturnTo%3D%252F%253Fpopular%253Drent#note`,
  );
  expect(browser.history.length).toBe(before);
  expect(browser.history.state).toEqual({ retained: true });
  expect(routeHref("/")).toBe(entry);
});

test("Back restores the replaced Home categories and Forward restores the detail URL", async () => {
  const entries: string[] = [];
  const unsubscribe = subscribeToHistory(() => entries.push(readLocation()));
  const before = browser.history.length;

  try {
    navigate("/");
    expect(entries).toEqual([]);
    navigate("/?popular=rent&trailers=tv", true);
    expect(browser.history.length).toBe(before);
    navigate("/movies/693134");
    expect(browser.history.length).toBe(before + 1);

    const back = new Promise<void>((resolve) =>
      browser.addEventListener("popstate", () => resolve(), { once: true }),
    );
    browser.history.back();
    await back;
    expect(browser.location.href).toBe(`${entry}?route=%2F%3Fpopular%3Drent%26trailers%3Dtv`);
    expect(entries).toEqual([
      "/?popular=rent&trailers=tv",
      "/movies/693134",
      "/?popular=rent&trailers=tv",
    ]);

    unsubscribe();
    const forward = new Promise<void>((resolve) =>
      browser.addEventListener("popstate", () => resolve(), { once: true }),
    );
    browser.history.forward();
    await forward;
    expect(readLocation()).toBe("/movies/693134");
    navigate("/settings");
    expect(entries).toHaveLength(3);
  } finally {
    unsubscribe();
  }
});

test.each([
  "?route=%2Fsettings&route=%2F",
  "?route=%2Fmovies%2F%25zz",
  "?route=%2Fsettings%3Fq%3D%25zz",
  "?route=%2F%2Foutside.invalid",
])("an invalid physical route (%s) canonicalizes to Not Found without a push", (search) => {
  browser.history.replaceState(null, "", `${entry}${search}`);
  const before = browser.history.length;

  expect(readLocation()).toBe("/invalid");
  canonicalizeEntry();
  expect(browser.location.href).toBe(`${entry}?route=%2Finvalid`);
  expect(browser.history.length).toBe(before);
});
