import { expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { mediaResponse } from "../../testing/media-fixtures";
import { Movie } from "./main";

test("the movie detail read defaults to the US listings cache", () => {
  expect([...Movie.queryOptions.detail({ id: "27" }).queryKey]).toEqual([
    "live-media",
    "film",
    "27",
    "US",
  ]);
});

test("movie details preserve a missing title", async () => {
  const queries = new QueryClient();
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, { location: browser.location });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign((input: RequestInfo | URL, init?: RequestInit) => mediaResponse(input, init), {
      preconnect: globalThis.fetch.preconnect,
    }),
  );
  try {
    const id = "999999999";
    await expect(queries.query(Movie.queryOptions.detail({ id }))).rejects.toMatchObject({
      _tag: "MediaNotFound",
      id,
    });
  } finally {
    wire.mockRestore();
    queries.clear();
    await browser.happyDOM.close();
  }
});
