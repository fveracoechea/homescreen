import { expect, spyOn, test } from "bun:test";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";

Bun.env.TMDB_API_ACCESS_TOKEN = "synthetic-test-token";
Bun.env.ZIP_CODE = "02139";
const { mediaApp } = await import("./main");

function readWeatherRpc(payload: unknown = {}) {
  return mediaApp.request("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag: "Weather", payload, headers: [] }),
  });
}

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

test("provider failures do not expose the upstream error or ZIP and do not cache the failure", async () => {
  const upstream = mockUpstream([
    http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
      HttpResponse.json({ reason: "Private ZIP: 02139" }, { status: 503 }),
    ),
  ]);
  try {
    const response = await mediaApp.request("/media/weather");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Weather is unavailable" });
    const rpc = await readWeatherRpc();
    expect(rpc.status).toBe(200);
    expect(await rpc.json()).toEqual([
      {
        _tag: "Exit",
        requestId: 0,
        exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "WeatherUnavailable" } }] },
      },
    ]);
    expect(upstream).toHaveBeenCalledTimes(2);
  } finally {
    upstream.mockRestore();
  }
});

test.each([{ hourly: { weather_code: [1.5] } }, { current: { time: 1.5 } }])(
  "weather rejects a forecast with malformed known fields: %j",
  async ({ hourly, current }) => {
    const upstream = mockUpstream([
      http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
        HttpResponse.json({ results: [{ postcodes: ["02139"], latitude: 42, longitude: -71 }] }),
      ),
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        HttpResponse.json({
          timezone: "America/New_York",
          utc_offset_seconds: -18000,
          current: { temperature_2m: 48, weather_code: 0, is_day: 1, ...current },
          hourly,
        }),
      ),
    ]);
    try {
      const response = await readWeatherRpc();
      expect(await response.json()).toEqual([
        {
          _tag: "Exit",
          requestId: 0,
          exit: {
            _tag: "Failure",
            cause: [{ _tag: "Fail", error: { _tag: "WeatherUnavailable" } }],
          },
        },
      ]);
    } finally {
      upstream.mockRestore();
    }
  },
);

test("weather exposes hourly readings across midnight and seven days after today", async () => {
  const time = [
    "2026-10-30",
    "2026-10-31",
    "2026-11-01",
    "2026-11-02",
    "2026-11-03",
    "2026-11-04",
    "2026-11-05",
    "2026-11-06",
  ];
  const unix = (date: string) => Date.parse(date) / 1000;
  const yesterday = "2026-10-29T23:00:00-04:00";
  const midnight = "2026-10-30T00:00:00-04:00";
  const afterMidnight = "2026-10-30T01:00:00-04:00";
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
      expect(query.get("timezone")).toBe("auto");
      expect(query.get("timeformat")).toBe("unixtime");
      expect(query.get("past_hours")).toBe("5");
      expect(query.get("forecast_hours")).toBe("14");
      expect(query.get("forecast_days")).toBe("8");
      expect(query.getAll("current")).toEqual(["temperature_2m", "weather_code", "is_day"]);
      expect(query.getAll("hourly")).toEqual([
        "temperature_2m",
        "relative_humidity_2m",
        "weather_code",
        "is_day",
      ]);
      expect(query.getAll("daily")).toEqual([
        "temperature_2m_max",
        "temperature_2m_min",
        "weather_code",
      ]);
      return HttpResponse.json({
        latitude: 42.38,
        longitude: -71.11,
        timezone: "America/New_York",
        utc_offset_seconds: -14400,
        current: {
          time: unix("2026-10-30T00:15:00-04:00"),
          temperature_2m: 51.4,
          weather_code: 2,
          is_day: 0,
        },
        hourly: {
          time: [yesterday, midnight, afterMidnight].map(unix),
          temperature_2m: [42, 57, 48],
          relative_humidity_2m: [82, 63, 101],
          weather_code: [0, 61],
          is_day: [0, 0],
        },
        daily: {
          time: time.map((date) => unix(`${date}T00:00:00-04:00`)),
          temperature_2m_max: [57, 59, 60, 55, 58, 62, 51, 50],
          temperature_2m_min: [42, 40, 38, 43, 42, 47, 38, 35],
          weather_code: [3, 2, 0, 61, 3, 0, 2, 61],
        },
      });
    }),
  ];
  const upstream = mockUpstream(handlers);
  try {
    const response = await mediaApp.request("/media/weather", { headers: { origin: "null" } });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    const expected = {
      weather: {
        temperatureF: 51.4,
        conditionCode: 2,
        isDay: false,
        timeZone: "America/New_York",
        hourly: [
          {
            timestamp: Date.parse(yesterday),
            temperatureF: 42,
            humidityPercent: 82,
            conditionCode: 0,
            isDay: false,
          },
          {
            timestamp: Date.parse(midnight),
            temperatureF: 57,
            humidityPercent: 63,
            conditionCode: 61,
            isDay: false,
          },
          { timestamp: Date.parse(afterMidnight), temperatureF: 48, humidityPercent: null },
        ],
        nextDays: [
          { date: "2026-10-31", highF: 59, lowF: 40, conditionCode: 2 },
          { date: "2026-11-01", highF: 60, lowF: 38, conditionCode: 0 },
          { date: "2026-11-02", highF: 55, lowF: 43, conditionCode: 61 },
          { date: "2026-11-03", highF: 58, lowF: 42, conditionCode: 3 },
          { date: "2026-11-04", highF: 62, lowF: 47, conditionCode: 0 },
          { date: "2026-11-05", highF: 51, lowF: 38, conditionCode: 2 },
          { date: "2026-11-06", highF: 50, lowF: 35, conditionCode: 61 },
        ],
      },
    };
    expect(await response.json()).toEqual(expected);
    const next = await readWeatherRpc();
    expect(next.status).toBe(200);
    expect(next.headers.get("access-control-allow-origin")).toBe("*");
    expect(await next.json()).toEqual([
      { _tag: "Exit", requestId: 0, exit: { _tag: "Success", value: expected } },
    ]);
    expect(upstream).toHaveBeenCalledTimes(2);
  } finally {
    upstream.mockRestore();
  }
});

test.each([{ payload: { zip: "02138" } }, { payload: null }, { payload: [] }])(
  "weather RPC rejects a payload other than an empty object: %j",
  async ({ payload }) => {
    const response = await readWeatherRpc(payload);
    expect(response.status).toBe(400);
  },
);
