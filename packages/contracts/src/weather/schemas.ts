import { z } from "zod";

export const WeatherOutput = z.object({
  weather: z
    .object({
      temperatureF: z.number(),
      conditionCode: z.int(),
      isDay: z.boolean(),
    })
    .nullable(),
});
