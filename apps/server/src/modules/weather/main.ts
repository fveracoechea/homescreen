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
const hourlyTime = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):00$/;
const forecastDays = 8;

function readToday(hourly: Forecast["hourly"], date: string): Reading["today"] {
  if (!hourly?.time) return [];
  const samples = new Map<number, Reading["today"][number]>();
  for (const [index, time] of hourly.time.entries()) {
    if (typeof time !== "string") continue;
    const match = hourlyTime.exec(time);
    if (!match || match[1] !== date) continue;
    const hour = Number(match[2]);
    const temperatureF = hourly.temperature_2m?.[index];
    const conditionCode = hourly.weather_code?.[index];
    const daylight = hourly.is_day?.[index];
    if (
      temperatureF === undefined ||
      conditionCode === undefined ||
      (daylight !== 0 && daylight !== 1)
    )
      continue;
    samples.set(hour, { hour, temperatureF, conditionCode, isDay: daylight === 1 });
  }
  return [...samples.values()].sort((a, b) => a.hour - b.hour);
}

function readNextDays(daily: Forecast["daily"], today: string): Reading["nextDays"] {
  const {
    time,
    temperature_2m_max: highs = [],
    temperature_2m_min: lows = [],
    weather_code: codes = [],
  } = daily ?? {};
  if (time?.[0] !== today) return [];
  const days: Reading["nextDays"] = [];
  for (const [offset, value] of time.slice(1, forecastDays).entries()) {
    const index = offset + 1;
    const { data: date } = isoDate.safeParse(value);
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
  const { current, hourly, daily } = await forecast("@get/v1/forecast", {
    query: {
      latitude: String(coordinates.latitude),
      longitude: String(coordinates.longitude),
      current: ["temperature_2m", "weather_code", "is_day"],
      hourly: ["temperature_2m", "weather_code", "is_day"],
      daily: ["temperature_2m_max", "temperature_2m_min", "weather_code"],
      temperature_unit: "fahrenheit",
      timezone: "auto",
      forecast_days: forecastDays,
    },
  });
  if (!current) throw new Error("No current conditions");
  const { temperature_2m: temperatureF, weather_code: conditionCode, is_day: daylight } = current;
  if (
    temperatureF === undefined ||
    conditionCode === undefined ||
    (daylight !== 0 && daylight !== 1)
  )
    throw new Error("Incomplete current conditions");
  const date = typeof current.time === "string" ? current.time.slice(0, 10) : "";
  return {
    temperatureF,
    conditionCode,
    isDay: daylight === 1,
    today: readToday(hourly, date),
    nextDays: readNextDays(daily, date),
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
