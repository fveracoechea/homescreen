import { expect, test } from "bun:test";
import { generateLiveContracts } from "./live-contracts";
import {
  FilmResponse,
  CreditsResponse,
  ProvidersResponse,
} from "@homescreen/contracts/media-catalog/generated/schemas";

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
