import { z } from "zod";

export const WeatherOutput = z.object({
  weather: z
    .object({
      temperatureF: z.number(),
      conditionCode: z.int(),
      isDay: z.boolean(),
      timeZone: z.string(),
      hourly: z.array(
        z.object({
          timestamp: z.int(),
          temperatureF: z.number(),
          humidityPercent: z.number().min(0).max(100).nullable(),
          conditionCode: z.int().optional(),
          isDay: z.boolean().optional(),
        }),
      ),
      nextDays: z
        .array(
          z.object({
            date: z.iso.date(),
            highF: z.number(),
            lowF: z.number(),
            conditionCode: z.int(),
          }),
        )
        .max(7),
    })
    .nullable(),
});
