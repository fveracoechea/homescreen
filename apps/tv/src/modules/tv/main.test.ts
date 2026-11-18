import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Tv } from "./main";
import { Movie } from "../movie/main";
import { MediaApi } from "../media-api/main";
import { movieFetch } from "../../development/movie-http";

const client = new QueryClient();

test("movie and TV resources with the same ID remain independent through their public sources", async () => {
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/tv/11", () =>
        HttpResponse.json({ name: "TV Eleven" }),
      ),
      http.get("https://api.themoviedb.org/3/movie/11", () =>
        HttpResponse.json({ title: "Movie Eleven" }),
      ),
    ]),
  });
  const tv = Tv.create({ api });
  const movie = Movie.create({ api });
  try {
    expect(Tv.UI.Details).toBeFunction();
    expect(Tv.selectors.title(await client.query(tv.$.details({ id: 11 })))).toBe("TV Eleven");
    expect(Movie.selectors.title(await client.query(movie.$.details({ id: 11 })))).toBe(
      "Movie Eleven",
    );
    expect(client.getQueryData(tv.$.details({ id: 11 }).queryKey)?.name).toBe("TV Eleven");
  } finally {
    movie.dispose();
    client.clear();
  }
});
