import { createFetch, createSchema } from "@better-fetch/fetch";
import { forecastRoutes, geocodingRoutes } from "@homescreen/contracts/open-meteo/schemas";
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

async function readCurrent(zip: string) {
  const location = await geocode("@get/v1/search", {
    query: { name: zip, countryCode: "US" },
  });
  const coordinates = location.results?.find(({ postcodes }) => postcodes?.includes(zip));
  if (coordinates?.latitude === undefined || coordinates.longitude === undefined)
    throw new Error("No weather location");
  const { current } = await forecast("@get/v1/forecast", {
    query: {
      latitude: String(coordinates.latitude),
      longitude: String(coordinates.longitude),
      current: ["temperature_2m", "weather_code", "is_day"],
      temperature_unit: "fahrenheit",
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
  return {
    temperatureF,
    conditionCode,
    isDay: daylight === 1,
  };
}

interface CachedWeather {
  expiresAt: number;
  reading: ReturnType<typeof readCurrent>;
}

let cached: CachedWeather | undefined;

export const Weather = {
  current() {
    const zip = Env.ZIP_CODE;
    if (!zip) return null;
    if (cached && cached.expiresAt > Date.now()) return cached.reading;
    const reading = readCurrent(zip).catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
    cached = { expiresAt: Date.now() + freshness, reading };
    return reading;
  },
};
