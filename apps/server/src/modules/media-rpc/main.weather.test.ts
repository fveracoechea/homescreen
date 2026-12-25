import { afterEach, expect, spyOn, test } from "bun:test";
import { ConfigProvider, Context, Effect, Fiber, Layer, Logger, Metric, Tracer } from "effect";
import { HttpRouter } from "effect/http";
import { TestClock } from "effect/testing";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { EffectTest } from "../../lib/effect-test";
import {
  mediaHttp,
  mediaWebHandler,
  readRpcSuccess,
  rpcRequest,
} from "../../media-http.test-helper";
import { MediaRpc } from "./main";

const diagnostics: unknown[] = [];
const logger = Logger.make(({ logLevel, message }) => {
  if (logLevel === "Warn" || logLevel === "Error") diagnostics.push(message);
});
const request = mediaHttp({ zip: "02139", logger });
const disabledRequest = mediaHttp({ logger });
const unavailable = [
  {
    _tag: "Exit",
    requestId: 0,
    exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "WeatherUnavailable" } }] },
  },
];

afterEach(() => {
  diagnostics.length = 0;
});

function weatherRequest(payload?: unknown) {
  return rpcRequest({ tag: "Weather", payload });
}

function readWeatherRpc(payload?: unknown) {
  return request("/media/rpc", weatherRequest(payload));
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

interface MetricStateInput {
  metrics: Metric.MetricRegistry;
  id: string;
  operation: string;
}

function metricState(input: MetricStateInput) {
  const { metrics, id, operation } = input;
  return Metric.snapshotUnsafe(Context.make(Metric.MetricRegistry, metrics)).find(
    (entry) => entry.id === `open_meteo_${id}` && entry.attributes?.operation === operation,
  )?.state;
}

test("disabled Weather returns null without contacting Open-Meteo", async () => {
  const upstream = mockUpstream([]);
  try {
    const response = await disabledRequest("/media/rpc", weatherRequest());
    expect(response.headers.has("homescreen-media-recovery")).toBe(false);
    expect(await readRpcSuccess(response)).toEqual({ weather: null });
    expect(upstream).not.toHaveBeenCalled();
  } finally {
    upstream.mockRestore();
  }
});

test("provider failures do not expose the upstream error or ZIP and do not cache the failure", async () => {
  const upstream = mockUpstream([
    http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
      HttpResponse.json({ reason: "Private ZIP: 02139" }, { status: 503 }),
    ),
  ]);
  try {
    for (let read = 0; read < 2; read++) {
      const response = await readWeatherRpc();
      expect(response.status).toBe(200);
      expect(response.headers.get("homescreen-media-recovery")).toBe("retry");
      expect(await response.json()).toEqual(unavailable);
    }
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(diagnostics).toEqual([
      ["Weather unavailable", { reason: "provider-rejection", status: 503 }],
      ["Weather unavailable", { reason: "provider-rejection", status: 503 }],
    ]);
  } finally {
    upstream.mockRestore();
  }
});

test.each([
  ["authentication", () => new HttpResponse(null, { status: 401 })],
  ["not-found", () => new HttpResponse(null, { status: 404 })],
  ["invalid schema", () => HttpResponse.json({ results: "invalid" })],
  ["no matching location", () => HttpResponse.json({ results: [] })],
] as const)(
  "Weather %s returns a permanent failure and can be read again",
  async (_name, failure) => {
    const { call, dispose } = mediaWebHandler({ zip: "00501", logger });
    const upstream = mockUpstream([
      http.get("https://geocoding-api.open-meteo.com/v1/search", failure, { once: true }),
      http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
        HttpResponse.json({ results: [{ postcodes: ["00501"], latitude: 42, longitude: -71 }] }),
      ),
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        HttpResponse.json({
          timezone: "America/New_York",
          utc_offset_seconds: -18000,
          current: { temperature_2m: 48, weather_code: 0, is_day: 1 },
        }),
      ),
    ]);
    try {
      const read = call({ tag: "Weather" });
      await EffectTest.run({
        layer: Layer.empty,
        effect: Effect.gen(function* () {
          const response = yield* read;
          expect(response.status).toBe(200);
          expect(response.headers.has("homescreen-media-recovery")).toBe(false);
          expect(yield* Effect.promise(() => response.json())).toEqual(unavailable);
          const recovered = yield* read;
          expect(yield* Effect.promise(() => readRpcSuccess(recovered))).toMatchObject({
            weather: { temperatureF: 48 },
          });
          expect(upstream).toHaveBeenCalledTimes(3);
        }),
      });
    } finally {
      upstream.mockRestore();
      await dispose();
    }
  },
);

test("Open-Meteo reports throttling and decode errors without logging or tracing private inputs", async () => {
  const zip = "94309";
  const latitude = "42.123456";
  const longitude = "-71.654321";
  const payload = "private-forecast-field";
  const registry: Metric.MetricRegistry = new Map();
  const report = Promise.withResolvers<string>();
  const spans: Tracer.Span[] = [];
  const logged: unknown[] = [];
  const fetchWeather = mediaHttp({
    zip,
    metrics: registry,
    openMeteoMetricsLogIntervalMs: 100,
    logger: Logger.make(({ message }) => {
      logged.push(message);
      if (Array.isArray(message) && message[0] === "Open-Meteo metrics") {
        const dump: unknown = message[1];
        if (typeof dump === "string" && dump.includes("invalid-response")) report.resolve(dump);
      }
    }),
    tracer: Tracer.make({
      span(options) {
        const span = new Tracer.NativeSpan(options);
        spans.push(span);
        return span;
      },
    }),
  });
  const upstream = mockUpstream([
    http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
      HttpResponse.json({
        results: [{ postcodes: [zip], latitude: Number(latitude), longitude: Number(longitude) }],
      }),
    ),
    http.get(
      "https://api.open-meteo.com/v1/forecast",
      () => HttpResponse.text(payload, { status: 429 }),
      { once: true },
    ),
    http.get("https://api.open-meteo.com/v1/forecast", () => HttpResponse.text(payload)),
  ]);
  try {
    for (let read = 0; read < 2; read++) {
      const response = await fetchWeather("/media/rpc", weatherRequest());
      expect(await response.json()).toEqual(unavailable);
    }
    expect(
      metricState({ metrics: registry, id: "http_status_class", operation: "forecast" }),
    ).toEqual({
      occurrences: new Map([
        ["4xx", 1],
        ["2xx", 1],
      ]),
    });
    expect(
      metricState({ metrics: registry, id: "requests_peak_active", operation: "total" }),
    ).toEqual({ value: 1 });
    const dump = await Promise.race([
      report.promise,
      Bun.sleep(1500).then(() => {
        throw new Error("Open-Meteo did not report the invalid response");
      }),
    ]);
    expect(dump).toContain("throttled");
    const telemetry = JSON.stringify({
      logged,
      spans: spans.map(({ name, attributes }) => ({ name, attributes: [...attributes] })),
    });
    for (const secret of [zip, latitude, longitude, "open-meteo.com", payload]) {
      expect(telemetry).not.toContain(secret);
    }
  } finally {
    upstream.mockRestore();
  }
});

test("Weather honors a provider cooldown without waiting or counting a blocked upstream send", async () => {
  const forecastUrl = "https://api.open-meteo.com/v1/forecast";
  const upstream = mockUpstream([
    http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
      HttpResponse.json({ results: [{ postcodes: ["02139"], latitude: 42, longitude: -71 }] }),
    ),
    http.get(
      forecastUrl,
      () => new HttpResponse(null, { status: 503, headers: { "Retry-After": "12" } }),
      { once: true },
    ),
    http.get(forecastUrl, () =>
      HttpResponse.json({
        timezone: "America/New_York",
        utc_offset_seconds: -18000,
        current: { temperature_2m: 48, weather_code: 0, is_day: 1 },
      }),
    ),
  ]);
  const { handler, dispose } = HttpRouter.toWebHandler(
    MediaRpc.layer.pipe(
      Layer.provide(
        ConfigProvider.layer(
          ConfigProvider.fromUnknown({
            TMDB_API_ACCESS_TOKEN: "weather-test-token",
            ZIP_CODE: "02139",
          }),
        ),
      ),
    ),
    { disableLogger: true },
  );
  const metrics: Metric.MetricRegistry = new Map();
  try {
    await EffectTest.run({
      layer: Layer.merge(Logger.layer([logger]), Layer.succeed(Metric.MetricRegistry, metrics)),
      effect: Effect.gen(function* () {
        const context = yield* Effect.context<never>();
        const refresh = Effect.promise(() =>
          handler(new Request("http://localhost/media/rpc", weatherRequest()), context),
        );
        const failed = yield* refresh;
        expect(yield* Effect.promise(() => failed.json())).toEqual(unavailable);
        expect(upstream).toHaveBeenCalledTimes(2);

        yield* TestClock.adjust("11999 millis");
        const blocked = yield* refresh;
        expect(yield* Effect.promise(() => blocked.json())).toEqual(unavailable);
        expect(upstream).toHaveBeenCalledTimes(3);
        expect(
          metricState({ metrics, id: "requests_started", operation: "forecast" }),
        ).toMatchObject({ count: 1 });
        expect(diagnostics).toEqual([
          ["Weather unavailable", { reason: "provider-rejection", status: 503 }],
          ["Weather unavailable", { reason: "provider-cooldown", status: 503 }],
        ]);

        yield* TestClock.adjust("1 millis");
        const recovered = yield* refresh;
        expect(yield* Effect.promise(() => readRpcSuccess(recovered))).toMatchObject({
          weather: { temperatureF: 48 },
        });
        expect(upstream).toHaveBeenCalledTimes(5);
      }),
    });
  } finally {
    upstream.mockRestore();
    await dispose();
  }
});

test("Weather skips upstream until ten minutes elapse, then recovers from a failed refresh", async () => {
  const forecastStarted = Promise.withResolvers<AbortSignal>();
  const forecastAborted = Promise.withResolvers<void>();
  const releaseForecast = Promise.withResolvers<void>();
  const forecast = HttpResponse.json({
    timezone: "America/New_York",
    utc_offset_seconds: -18000,
    current: { temperature_2m: 48, weather_code: 0, is_day: 1 },
  });
  const upstream = mockUpstream([
    http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
      HttpResponse.json({ results: [{ postcodes: ["02139"], latitude: 42, longitude: -71 }] }),
    ),
    http.get("https://api.open-meteo.com/v1/forecast", () => forecast.clone(), { once: true }),
    http.get(
      "https://api.open-meteo.com/v1/forecast",
      async ({ request }) => {
        request.signal.addEventListener("abort", () => forecastAborted.resolve(), { once: true });
        forecastStarted.resolve(request.signal);
        await releaseForecast.promise;
        return HttpResponse.json({ private: "abandoned forecast" });
      },
      { once: true },
    ),
    http.get("https://api.open-meteo.com/v1/forecast", () => forecast),
  ]);
  const { handler, dispose } = HttpRouter.toWebHandler(
    MediaRpc.layer.pipe(
      Layer.provide(
        ConfigProvider.layer(
          ConfigProvider.fromUnknown({
            TMDB_API_ACCESS_TOKEN: "weather-test-token",
            ZIP_CODE: "02139",
          }),
        ),
      ),
    ),
    { disableLogger: true },
  );
  const metrics: Metric.MetricRegistry = new Map();
  try {
    await EffectTest.run({
      layer: Layer.merge(Logger.layer([logger]), Layer.succeed(Metric.MetricRegistry, metrics)),
      effect: Effect.gen(function* () {
        const context = yield* Effect.context<never>();
        const refresh = Effect.promise(() =>
          handler(new Request("http://localhost/media/rpc", weatherRequest()), context),
        );
        const weather = { weather: { temperatureF: 48 } };
        const cold = yield* refresh;
        expect(yield* Effect.promise(() => readRpcSuccess(cold))).toMatchObject(weather);
        yield* TestClock.adjust("599999 millis");
        const hit = yield* refresh;
        expect(yield* Effect.promise(() => readRpcSuccess(hit))).toMatchObject(weather);
        expect(upstream).toHaveBeenCalledTimes(2);
        yield* TestClock.adjust("1 millis");
        const stalled = yield* Effect.forkChild(refresh);
        const signal = yield* Effect.promise(() => forecastStarted.promise);
        yield* TestClock.adjust("3999 millis");
        expect(signal.aborted).toBe(false);
        yield* TestClock.adjust("1 millis");
        const response = yield* Fiber.join(stalled);
        yield* Effect.promise(() => forecastAborted.promise);
        expect(response.status).toBe(200);
        expect(yield* Effect.promise(() => response.json())).toEqual(unavailable);
        const next = yield* refresh;
        expect(yield* Effect.promise(() => readRpcSuccess(next))).toMatchObject(weather);
        expect(upstream).toHaveBeenCalledTimes(6);
        expect(diagnostics).toEqual([["Weather unavailable", { reason: "timeout" }]]);
        expect(metricState({ metrics, id: "requests_started", operation: "locate" })).toMatchObject(
          { count: 3 },
        );
        expect(metricState({ metrics, id: "request_outcomes", operation: "forecast" })).toEqual({
          occurrences: new Map([
            ["timeout", 1],
            ["success", 2],
          ]),
        });
        expect(metricState({ metrics, id: "requests_active", operation: "total" })).toEqual({
          value: 0,
        });
        expect(
          metricState({ metrics, id: "request_duration_ms", operation: "forecast" }),
        ).toMatchObject({
          count: 3,
          max: 4000,
        });
      }),
    });
  } finally {
    releaseForecast.resolve();
    upstream.mockRestore();
    await dispose();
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
      expect(await response.json()).toEqual(unavailable);
      expect(diagnostics).toEqual([["Weather unavailable", { reason: "invalid-response" }]]);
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
    const response = await readWeatherRpc();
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
    expect(await readRpcSuccess(response)).toEqual(expected);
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
