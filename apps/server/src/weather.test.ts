import { expect, spyOn, test } from "bun:test";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";

Bun.env.TMDB_API_ACCESS_TOKEN = "synthetic-test-token";
Bun.env.ZIP_CODE = "02139";
const { mediaApp } = await import("./main");

function mockUpstream(handlers: HttpHandler[]) {
  return spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        const response = await getResponse(handlers, request);
        if (!response) throw new Error("Unhandled test request");
        return response;
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
}

test("provider failures do not expose the upstream error or ZIP", async () => {
  const upstream = mockUpstream([
    http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
      HttpResponse.json({ reason: "Private ZIP: 02139" }, { status: 503 }),
    ),
  ]);
  try {
    const response = await mediaApp.request("/media/weather");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Weather is unavailable" });
  } finally {
    upstream.mockRestore();
  }
});

test("weather resolves the server ZIP and exposes only Fahrenheit and conditions", async () => {
  const handlers = [
    http.get("https://geocoding-api.open-meteo.com/v1/search", ({ request }) => {
      const query = new URL(request.url).searchParams;
      expect(query.get("name")).toBe("02139");
      expect(query.get("countryCode")).toBe("US");
      return HttpResponse.json({
        results: [
          { latitude: 42.39, longitude: -71.13, postcodes: ["02138"] },
          { latitude: 42.38, longitude: -71.11, postcodes: ["02139"], newField: 42 },
        ],
        newField: 42,
      });
    }),
    http.get("https://api.open-meteo.com/v1/forecast", ({ request }) => {
      const query = new URL(request.url).searchParams;
      expect(query.get("latitude")).toBe("42.38");
      expect(query.get("longitude")).toBe("-71.11");
      expect(query.get("temperature_unit")).toBe("fahrenheit");
      expect(query.getAll("current")).toEqual(["temperature_2m", "weather_code", "is_day"]);
      return HttpResponse.json({
        latitude: 42.38,
        longitude: -71.11,
        current: { temperature_2m: 51.4, weather_code: 2, is_day: 1 },
      });
    }),
  ];
  const upstream = mockUpstream(handlers);
  try {
    const response = await mediaApp.request("/media/weather", { headers: { origin: "null" } });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    const expected = {
      weather: { temperatureF: 51.4, conditionCode: 2, isDay: true },
    };
    expect(await response.json()).toEqual(expected);
    const next = await mediaApp.request("/media/weather");
    expect(await next.json()).toEqual(expected);
    expect(upstream).toHaveBeenCalledTimes(2);
  } finally {
    upstream.mockRestore();
  }
});
