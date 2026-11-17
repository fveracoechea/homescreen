import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Tv } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";
const client = new QueryClient();

test("normalized TV inputs and different selectors share one validated cache entry", async () => {
  const urls: string[] = [];
  const source = Tv.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/tv/1399", ({ request }) => {
          urls.push(request.url);
          return HttpResponse.json({
            id: 1399,
            name:
              new URL(request.url).searchParams.get("language") === "fr-FR"
                ? "Le Trône de fer"
                : "Game of Thrones",
            number_of_seasons: 8,
          });
        }),
      ]),
    }),
  });
  try {
    const raw = source.$.details({ id: 1399 });
    expect((await client.query(raw)).number_of_seasons).toBe(8);
    const title = new QueryObserver(
      client,
      source.$.details({ id: 1399, language: "en-US", select: Tv.selectors.title }),
    );
    expect(title.getCurrentResult().data).toBe("Game of Thrones");
    expect(source.$.details({ id: 1399, language: "en-US" }).queryKey).toEqual(raw.queryKey);
    expect(raw.queryKey.slice(0, 3)).toEqual(["media", "v3", "tv-series-details"]);
    expect(raw.queryKey).toContainEqual({ id: 1399, language: "en-US" });
    expect(client.getQueryData(raw.queryKey)).toEqual({
      id: 1399,
      name: "Game of Thrones",
      number_of_seasons: 8,
    });
    expect(urls).toEqual(["https://api.themoviedb.org/3/tv/1399?language=en-US"]);
    expect(source.$.details({ id: 1400 }).queryKey).not.toEqual(raw.queryKey);
    expect(source.$.details({ id: 1399, language: "fr-FR" }).queryKey).not.toEqual(raw.queryKey);
    expect((await client.query(source.$.details({ id: 1399, language: "fr-FR" }))).name).toBe(
      "Le Trône de fer",
    );
    expect(urls.at(-1)).toBe("https://api.themoviedb.org/3/tv/1399?language=fr-FR");
    expect(client.getQueryData(raw.queryKey)?.name).toBe("Game of Thrones");
  } finally {
    client.clear();
  }
});

test("ordinary TV reads fail locally without an injected mock transport", async () => {
  try {
    expect(await client.query(Tv.$.details({ id: 1399 })).catch((error: unknown) => error)).toEqual(
      new Error("TV data source is unconfigured"),
    );
  } finally {
    client.clear();
  }
});
