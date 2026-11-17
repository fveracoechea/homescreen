import { expect, test } from "bun:test";
import { http, HttpResponse } from "msw/http";
import { MediaApi } from "./main";
import { movieFetch } from "../../development/movie-http";

test("explicit TV rating writes send corrected JSON bodies with central mock authorization", async () => {
  const captured: Request[] = [];
  const api = MediaApi.create({
    syntheticSession: { scope: "alice", accountObjectId: "alice", accessToken: "synthetic-alice" },
    fetch: movieFetch([
      http.post("https://api.themoviedb.org/3/tv/1399/rating", ({ request }) => {
        captured.push(request);
        return HttpResponse.json({ status_code: 1, status_message: "Success." });
      }),
      http.post("https://api.themoviedb.org/3/tv/1399/season/1/episode/1/rating", ({ request }) => {
        captured.push(request);
        return HttpResponse.json({ status_code: 1 });
      }),
    ]),
  });
  expect(
    (await api.tvSeriesAddRating({ params: { series_id: 1399 }, query: {}, body: { value: 8.5 } }))
      .status_code,
  ).toBe(1);
  expect(
    (
      await api.tvEpisodeAddRating({
        params: { series_id: 1399, season_number: 1, episode_number: 1 },
        query: {},
        body: { value: 9 },
      })
    ).status_code,
  ).toBe(1);
  expect(captured).toHaveLength(2);
  expect(await captured[0]?.json()).toEqual({ value: 8.5 });
  expect(await captured[1]?.json()).toEqual({ value: 9 });
  for (const request of captured) {
    expect(request.headers.get("authorization")).toBe("Bearer synthetic-alice");
    expect(request.headers.get("content-type")).toBe("application/json;charset=utf-8");
  }
  expect(
    await api
      .tvSeriesAddRating({
        params: { series_id: 1399 },
        query: {},
        // @ts-expect-error The public runtime boundary must also reject legacy wrapper bodies.
        body: { RAW_BODY: "{}" },
      })
      .catch((error: unknown) => error),
  ).toBeInstanceOf(Error);
  expect(captured).toHaveLength(2);
  api.session.replace(null);
  expect(
    await api
      .tvSeriesAddRating({ params: { series_id: 1399 }, query: {}, body: { value: 8 } })
      .catch((error: unknown) => error),
  ).toEqual(new Error("Mock account session is unavailable"));
});

test.each([401, 404, 429, 503])(
  "TV HTTP %s diagnostics retain status without raw upstream messages",
  async (status) => {
    const api = MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/tv/1399", () =>
          HttpResponse.json({ status_message: "unsafe-token", raw: "unsafe-token" }, { status }),
        ),
      ]),
    });
    const error: unknown = await api
      .tvSeriesDetails({ params: { series_id: 1399 }, query: {} })
      .catch((error: unknown) => error);
    expect(error).toMatchObject({
      name: "MediaRequestError",
      kind: "http",
      status,
      message: `TV request failed (HTTP ${status})`,
    });
    expect(String(error)).not.toContain("unsafe-token");
    expect(JSON.stringify(error)).not.toContain("unsafe-token");
  },
);

test("TV cancellation does not become a network failure and unmatched mocks never fall through", async () => {
  const api = MediaApi.create({ fetch: movieFetch([]) });
  const controller = new AbortController();
  controller.abort();
  const cancelled: unknown = await api
    .tvSeriesDetails({ params: { series_id: 1399 }, query: {}, signal: controller.signal })
    .catch((error: unknown) => error);
  expect(cancelled).toMatchObject({
    name: "AbortError",
    kind: "cancelled",
    message: "TV request cancelled",
  });
  const unmatched: unknown = await api
    .tvSeriesDetails({ params: { series_id: 1399 }, query: {} })
    .catch((error: unknown) => error);
  expect(unmatched).toMatchObject({
    name: "MediaRequestError",
    kind: "network",
    message: "TV request could not be completed",
  });
});

test("TV body optionality is preserved, invalid nested paths cannot execute, and replaced sessions discard late writes", async () => {
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const captured: Request[] = [];
  const api = MediaApi.create({
    syntheticSession: { scope: "alice", accountObjectId: "alice", accessToken: "synthetic-alice" },
    fetch: movieFetch([
      http.post("https://api.themoviedb.org/3/tv/1399/rating", async ({ request }) => {
        captured.push(request);
        await ready;
        return HttpResponse.json({ status_code: 1 });
      }),
    ]),
  });
  const write = api.tvSeriesAddRating({ params: { series_id: 1399 }, query: {} });
  api.session.replace({ scope: "bob", accountObjectId: "bob", accessToken: "synthetic-bob" });
  release();
  expect(await write.catch((error: unknown) => error)).toMatchObject({
    name: "AbortError",
    kind: "cancelled",
  });
  expect(captured).toHaveLength(1);
  expect(await captured[0]?.text()).toBe("");
  expect(
    await api
      .tvEpisodeDetails({
        params: { series_id: 1399, season_number: 1, episode_number: 1.5 },
        query: {},
      })
      .catch((error: unknown) => error),
  ).toBeInstanceOf(Error);
  expect(captured).toHaveLength(1);
});

test("TV series, season and episode reads validate nested inputs and outputs", async () => {
  const requests: string[] = [];
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/tv/1399", ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json({
          id: 1399,
          name: "Game of Thrones",
          seasons: [{ vote_average: 8.3 }],
          production_companies: [{ logo_path: null }],
        });
      }),
      http.get("https://api.themoviedb.org/3/tv/1399/season/1", () =>
        HttpResponse.json({
          season_number: 1,
          episodes: [{ name: "Winter Is Coming", crew: [{ profile_path: null }] }],
        }),
      ),
      http.get("https://api.themoviedb.org/3/tv/1399/season/1/episode/1", () =>
        HttpResponse.json({ name: "Winter Is Coming", crew: [{ profile_path: null }] }),
      ),
    ]),
  });
  expect((await api.tvSeriesDetails({ params: { series_id: 1399 }, query: {} })).name).toBe(
    "Game of Thrones",
  );
  expect(requests).toEqual(["https://api.themoviedb.org/3/tv/1399?language=en-US"]);
  expect(
    (await api.tvSeasonDetails({ params: { series_id: 1399, season_number: 1 }, query: {} }))
      .episodes?.[0]?.name,
  ).toBe("Winter Is Coming");
  expect(
    (
      await api.tvEpisodeDetails({
        params: { series_id: 1399, season_number: 1, episode_number: 1 },
        query: {},
      })
    ).crew?.[0]?.profile_path,
  ).toBeNull();
  expect(
    await api
      .tvSeriesDetails({ params: { series_id: 1.5 }, query: {} })
      .catch((error: unknown) => error),
  ).toBeInstanceOf(Error);
  expect(requests).toHaveLength(1);
});
