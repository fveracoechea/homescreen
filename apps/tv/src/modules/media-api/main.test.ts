import { expect, test } from "bun:test";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { EffectTest } from "../../testing/effect-test";
import { weatherRpcResponse } from "../../testing/media-fixtures";
import { MediaApiService } from "./main";

test("the media client resolves the packaged RPC path at request time and decodes the response", () => {
  Object.assign(globalThis, { location: new URL("http://localhost/index.html") });
  const fetch: typeof globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      const response = await weatherRpcResponse(new Request(input, init));
      if (!response) throw new Error("Unexpected Weather request");
      return response;
    },
    { preconnect() {} },
  );
  return EffectTest.run({
    layer: MediaApiService.layer,
    effect: Effect.gen(function* () {
      const api = yield* MediaApiService;
      expect(yield* api.Weather({})).toEqual({ weather: null });
    }).pipe(Effect.provideService(FetchHttpClient.Fetch, fetch)),
  });
});
