# TMDB homepage fetching

Researched 2026-11-20 against official documentation, published OpenAPI files, and TMDB staff/moderator replies.
The website behavior check used a fresh, logged-out browser session.
Direct forum fetches returned HTTP 403, so forum evidence below comes from search-indexed text of those first-party pages.

**The public API supports the ingredients, but does not promise identical homepage lists.**
A moderator explicitly describes the mixed homepage Streaming/On TV behavior as website-only. [1]
No newest-trailers operation appears in the published v3/v4 specifications; a March 2026 moderator reply still describes it as planned without a deadline. [2][3][4]

## Observed website loading

The homepage's inline scripts and captured XHR requests establish these behaviors. [20]

The homepage's inline script and browser network log confirm these behaviors. [20]

- Trending loads immediately through `GET /remote/panel?language=en-US&panel=trending_scroller&group=today`.
- An `IntersectionObserver` loads trailers, popular titles, and free titles when their rows enter view.
- Trailers initially request `panel=trailer_scroller&group=popular`; popular titles initially use `panel=popular_scroller&group=streaming`.
- Selecting another category requests only its panel as HTML. The script replaces that row and resets its horizontal scroll to zero.
- The script fetches a category again when revisited. It ignores clicks on the selected category.

Homescreen uses the public API instead of these private HTML endpoints.
Its rows share a two-minute Query cache, so revisiting a fresh category does not make another request.
Trending contains movies and TV series. Streaming and rental categories use movies; On TV uses series airing in the next seven days.
Trailer rows inspect at most 20 candidates, with four video requests at once, and select each title's newest official YouTube trailer.
This is a bounded candidate selection, not a global newest-trailers feed.

## Trending today and this week

| Tab       | Documented request                            |
| --------- | --------------------------------------------- |
| Today     | `GET /3/trending/all/day?language=en-US` [5]  |
| This week | `GET /3/trending/all/week?language=en-US` [5] |

`all` explicitly includes movies, TV shows, **and people**. [5]
For a movie/TV-only row, retain `media_type=movie` or `media_type=tv` and preserve the returned order.
That filtering is an application policy, not a documented movie-plus-TV request parameter. [1][5]
Do not sort trending results by `popularity`: TMDB calculates popularity and daily/weekly trending differently. [6]
The reference lists `language` but no region filter for trending. [5]
Whether these requests reproduce the website's exact IDs and order remains a browser/network verification question.

## What's popular

Requests below use `https://api.themoviedb.org`, with application authentication. [7]
For Discover calls, use `language=en-US&page=1&sort_by=popularity.desc&include_adult=false`; movies also support `include_video=false`. [8][9]
`R` means an explicitly chosen watch/release country, such as `US`, not a language setting. [8][9][10]

| Homepage tab | Documented public API ingredients                                                                                                                                                             | Equivalence limit                                                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Streaming    | `/3/discover/movie` and `/3/discover/tv`, each with `watch_region=R&with_watch_monetization_types=flatrate`. [8][9][11]                                                                       | Staff confirms the movie query; combining movie/TV results and their order is not a documented homepage algorithm. [1][11]                     |
| On TV        | `/3/tv/on_the_air?language=en-US&page=1`, optionally `timezone`; equivalent TV Discover uses `air_date.gte` and `air_date.lte` for the next seven days. [12]                                  | This is a TV-only approximation, **not** verified homepage equivalence. A moderator confirms the homepage On TV tab can mix movies and TV. [1] |
| For rent     | `/3/discover/movie` and `/3/discover/tv`, each with `watch_region=R&with_watch_monetization_types=rent`. [8][9][11]                                                                           | Staff confirms the movie query, not the homepage media mix, merge, or ranking. [11]                                                            |
| In theaters  | `/3/movie/now_playing?language=en-US&page=1&region=R`; alternatively movie Discover with `region=R&with_release_type=2%7C3&release_date.gte=YYYY-MM-DD&release_date.lte=YYYY-MM-DD`. [10][13] | Public Now Playing supplies its own date window. Homepage dates and any extra filters remain unverified. [13]                                  |

Staff's 2021 theater example uses `region=US&with_release_type=3|2`, without dates. [11]
That filters theatrical releases, but does not establish a current-release window.
Current Now Playing documentation explicitly includes date bounds in its equivalent Discover call. [13]
Release types `2` and `3` mean limited theatrical and theatrical; type `6` means TV. [10]
Type `6` is a movie release classification, not proof of the homepage On TV query. [8][10]

The 2022 moderator reply confirms that Discover movie/TV calls are independent and that the homepage's changing mixed selections are website-only. [1]
Therefore, merging by popularity or alternating types would be an application approximation, not an evidenced reconstruction.
`/3/movie/popular` alone is not Streaming: its documented equivalent has no availability filter. [14]

## Latest trailers

There is no documented cross-title newest-videos/trailers request. [2][3][4]
`/3/movie/latest` and `/3/tv/latest` return the newest database IDs, not the latest trailers. [3]

| Trailer tab | Possible public candidate pool, not the website's confirmed query |
| ----------- | ----------------------------------------------------------------- |
| Popular     | `/3/movie/popular` plus `/3/tv/popular`. [3][14]                  |
| Streaming   | The region-bound `flatrate` Discover queries above. [8][9]        |
| On TV       | The TV-only On The Air approximation above. [12]                  |
| For rent    | The region-bound `rent` Discover queries above. [8][9]            |
| In theaters | Movie Now Playing with `region=R`. [13]                           |

For each candidate ID, request `/3/movie/{id}/videos` or `/3/tv/{id}/videos`, with the chosen `language`. [15][16]
Results contain `key`, `site`, `type`, `official`, `published_at`, and video language/country fields. [15][16]
Choosing YouTube trailers, preferring official videos, and ordering by `published_at` are possible application policies, not verified homepage rules.
This yields trailers from the selected candidate pool, not the newest trailers across TMDB.
Detail requests can use `append_to_response=videos`; Discover/list calls do not gain a cross-title video aggregate from that parameter. [17]
No source reviewed establishes the homepage trailer cutoff, candidate pool, ranking, teaser inclusion, or one-video-per-title rule.

## Regions and private website requests

- `watch_region` pairs with `with_watch_monetization_types` or `with_watch_providers`; supported monetization values are `flatrate`, `free`, `ads`, `rent`, and `buy`. [8][9]
- Query `/3/watch/providers/regions` for countries with availability data. Do not treat a static documentation example as the current exhaustive country list. [18]
- `region` filters movie release information; it is distinct from `watch_region` and `language`. [8][10]
- `/3/watch/providers/movie` and `/3/watch/providers/tv` enumerate providers and accept `watch_region`. They do not return title feeds. [3]
- Per-title watch providers report country-specific availability. TMDB requires JustWatch attribution for this data and does not supply full provider deep links. [19]
- The published v3/v4 path inventories contain no homepage-panel operations. Any separately observed website fragment requests are undocumented website interfaces, not public API equivalents. [1][3][4]

The logged-out browser check confirms panel paths and loading triggers, not the server's region selection, media-merging algorithm, or ordering rules.

## Sources

1. [TMDB Talk: mixed Discover and Trending results](https://www.themoviedb.org/talk/629fafbf1cc4ff00673c7750), ticao2, **MOD**, 2022-06-08. Confirms mixed homepage Streaming/On TV and website-only behavior, not the implementation algorithm.
2. [TMDB Talk: Latest Trailers section on homepage](https://www.themoviedb.org/talk/69b025823b8575d0b04ebbb2), ticao2, **MOD**, 2026-03-10. Links the planned newest-video endpoint and gives no deadline.
3. [Complete published v3 OpenAPI](https://developer.themoviedb.org/v3/openapi/tmdb-api.json), fetched successfully, 148 paths.
4. [Complete published v4 OpenAPI](https://developer.themoviedb.org/v4/openapi/tmdb-api.json), fetched successfully, 18 paths.
5. [Trending: All](https://developer.themoviedb.org/reference/trending-all).
6. [Popularity and trending](https://developer.themoviedb.org/docs/popularity-and-trending).
7. [Application authentication](https://developer.themoviedb.org/docs/authentication-application).
8. [Discover movie](https://developer.themoviedb.org/reference/discover-movie).
9. [Discover TV](https://developer.themoviedb.org/reference/discover-tv).
10. [Region support and release types](https://developer.themoviedb.org/docs/region-support).
11. [TMDB Talk: popular streaming/rent/theaters](https://www.themoviedb.org/talk/6002a239223e20003fb6e10b), Travis Bell, **STAFF**, January 2021 thread. Supplies movie Discover examples and says provider data is region-bound.
12. [TV On The Air](https://developer.themoviedb.org/reference/tv-series-on-the-air-list).
13. [Movie Now Playing](https://developer.themoviedb.org/reference/movie-now-playing-list).
14. [Movie Popular](https://developer.themoviedb.org/reference/movie-popular-list).
15. [Movie videos](https://developer.themoviedb.org/reference/movie-videos).
16. [TV videos](https://developer.themoviedb.org/reference/tv-series-videos).
17. [Append to response](https://developer.themoviedb.org/docs/append-to-response).
18. [Watch provider available regions](https://developer.themoviedb.org/reference/watch-providers-available-regions).
19. [Movie watch providers and attribution](https://developer.themoviedb.org/reference/movie-watch-providers).
20. [TMDB homepage](https://www.themoviedb.org/?language=en-US), inline `queryPanel` / `createInview` functions and observed XHR requests, checked 2026-11-20.
