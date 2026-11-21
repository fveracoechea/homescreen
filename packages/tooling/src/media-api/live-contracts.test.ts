import { expect, test } from "bun:test";
import { generateLiveContracts } from "./live-contracts";
import { MediaSchemas } from "../../../../apps/tv/src/modules/media-api/schemas";
import {
  FilmResponse,
  CreditsResponse,
  ProvidersResponse,
  DiscoverMoviesQueryParams,
} from "@homescreen/contracts/media-catalog/generated/schemas";

test("server discovery accepts documented release-type lists without synthesizing request defaults", () => {
  expect(DiscoverMoviesQueryParams.parse({ with_release_type: "2|3" })).toEqual({
    with_release_type: "2|3",
  });
  expect(DiscoverMoviesQueryParams.parse({ with_release_type: "2,3" })).toEqual({
    with_release_type: "2,3",
  });
  expect(DiscoverMoviesQueryParams.safeParse({ with_release_type: 2 }).success).toBe(false);
  expect(DiscoverMoviesQueryParams.parse({})).toEqual({});
  expect(MediaSchemas.discoverMovie["@get/3/discover/movie"].query.parse({})).toEqual({
    include_adult: false,
    include_video: false,
    language: "en-US",
    page: 1,
    sort_by: "popularity.desc",
  });
});

test("the live read-only projection is reproducible and accepts actual null artwork without inventing response defaults", async () => {
  await generateLiveContracts(true);
  expect(FilmResponse.parse({})).toEqual({});
  expect(FilmResponse.parse({ id: 11, belongs_to_collection: null, backdrop_path: null })).toEqual({
    id: 11,
    belongs_to_collection: null,
    backdrop_path: null,
  });
  expect(CreditsResponse.parse({ cast: [{ profile_path: null }] })).toEqual({
    cast: [{ profile_path: null }],
  });
  expect(ProvidersResponse.parse({ results: { XY: { free: [{ provider_id: 8 }] } } })).toEqual({
    results: { XY: { free: [{ provider_id: 8 }] } },
  });
}, 15000);
