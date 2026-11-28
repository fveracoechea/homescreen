import { createFetch, createSchema } from "@better-fetch/fetch";
import { forecastRoutes, geocodingRoutes } from "@homescreen/contracts/open-meteo/schemas";
import type { WeatherOutput } from "@homescreen/contracts/weather/schemas";
import { z } from "zod";
import { Env } from "../../env";

const freshness = 10 * 60 * 1000;
const geocode = createFetch({
  baseURL: "https://geocoding-api.open-meteo.com",
  schema: createSchema(geocodingRoutes, { strict: true }),
  throw: true,
  timeout: 4000,
});

const forecast = createFetch({
  baseURL: "https://api.open-meteo.com",
  schema: createSchema(forecastRoutes, { strict: true }),
  throw: true,
  timeout: 4000,
});

type Reading = NonNullable<z.infer<typeof WeatherOutput>["weather"]>;
type Forecast = z.infer<(typeof forecastRoutes)["@get/v1/forecast"]["output"]>;
const isoDate = z.iso.date();
const forecastDays = 8;

function localDate(time: string | number | undefined, offset: number) {
  if (typeof time !== "number") return;
  const date = new Date((time + offset) * 1000);
  if (Number.isNaN(date.getTime())) return;
  return isoDate.safeParse(date.toISOString().slice(0, 10)).data;
}

function readDaylight(daylight: number | undefined) {
  if (daylight === 0 || daylight === 1) return daylight === 1;
}

function readHours(hourly: Forecast["hourly"]): Reading["hourly"] {
  if (!hourly?.time) return [];
  const samples: Reading["hourly"] = [];
  for (const [index, time] of hourly.time.entries()) {
    const temperatureF = hourly.temperature_2m?.[index];
    if (typeof time !== "number" || temperatureF === undefined) continue;
    const humidity = hourly.relative_humidity_2m?.[index];
    samples.push({
      timestamp: time * 1000,
      temperatureF,
      humidityPercent: humidity !== undefined && humidity >= 0 && humidity <= 100 ? humidity : null,
      conditionCode: hourly.weather_code?.[index],
      isDay: readDaylight(hourly.is_day?.[index]),
    });
  }
  return samples;
}

function readNextDays(
  daily: Forecast["daily"],
  today: string,
  offset: number,
): Reading["nextDays"] {
  const {
    time,
    temperature_2m_max: highs = [],
    temperature_2m_min: lows = [],
    weather_code: codes = [],
  } = daily ?? {};
  if (!time || localDate(time[0], offset) !== today) return [];
  const days: Reading["nextDays"] = [];
  for (let index = 1; index < Math.min(time.length, forecastDays); index++) {
    const date = localDate(time[index], offset);
    const highF = highs[index];
    const lowF = lows[index];
    const conditionCode = codes[index];
    if (!date || date <= today) continue;
    if (highF === undefined || lowF === undefined || highF < lowF || conditionCode === undefined)
      continue;
    days.push({ date, highF, lowF, conditionCode });
  }
  return days;
}

async function readWeather(zip: string): Promise<Reading> {
  const location = await geocode("@get/v1/search", {
    query: { name: zip, countryCode: "US" },
  });
  const coordinates = location.results?.find(({ postcodes }) => postcodes?.includes(zip));
  if (coordinates?.latitude === undefined || coordinates.longitude === undefined)
    throw new Error("No weather location");
  const { current, hourly, daily, timezone, utc_offset_seconds } = await forecast(
    "@get/v1/forecast",
    {
      query: {
        latitude: String(coordinates.latitude),
        longitude: String(coordinates.longitude),
        current: ["temperature_2m", "weather_code", "is_day"],
        hourly: ["temperature_2m", "relative_humidity_2m", "weather_code", "is_day"],
        daily: ["temperature_2m_max", "temperature_2m_min", "weather_code"],
        temperature_unit: "fahrenheit",
        timezone: "auto",
        timeformat: "unixtime",
        past_hours: 5,
        forecast_hours: 14,
        forecast_days: forecastDays,
      },
    },
  );
  if (!current || !timezone || utc_offset_seconds === undefined)
    throw new Error("No current conditions");
  const { temperature_2m: temperatureF, weather_code: conditionCode, is_day: daylight } = current;
  const isDay = readDaylight(daylight);
  if (temperatureF === undefined || conditionCode === undefined || isDay === undefined)
    throw new Error("Incomplete current conditions");
  const date = localDate(current.time, utc_offset_seconds);
  return {
    temperatureF,
    conditionCode,
    isDay,
    timeZone: timezone,
    hourly: readHours(hourly),
    nextDays: date ? readNextDays(daily, date, utc_offset_seconds) : [],
  };
}

interface CachedWeather {
  expiresAt: number;
  reading: ReturnType<typeof readWeather>;
}

let cached: CachedWeather | undefined;

export const Weather = {
  read() {
    const zip = Env.ZIP_CODE;
    if (!zip) return null;
    if (cached && cached.expiresAt > Date.now()) return cached.reading;
    const reading = readWeather(zip).catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
    cached = { expiresAt: Date.now() + freshness, reading };
    return reading;
  },
};
