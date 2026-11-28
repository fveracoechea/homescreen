import { z } from "zod";

export const WeatherOutput = z.object({
  weather: z
    .object({
      temperatureF: z.number(),
      conditionCode: z.int(),
      isDay: z.boolean(),
      today: z.array(
        z.object({
          hour: z.int().min(0).max(23),
          temperatureF: z.number(),
          conditionCode: z.int(),
          isDay: z.boolean(),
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
