import { CircleHelpIcon, SunIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import type { WeatherReading } from "../query-options/main";
import { describeCondition } from "./conditions";

const hourly = tv({
  slots: {
    row: "col-span-2 row-start-2 grid grid-cols-12 self-center text-center",
    hour: "grid justify-items-center gap-[var(--space-tight)] whitespace-nowrap tabular-nums",
    time: "text-[length:var(--type-forecast-hour)]",
    icon: "size-[var(--weather-hourly-icon)]",
    temperature: "text-[length:var(--type-forecast-temperature)] font-semibold",
  },
  variants: {
    sunny: { true: { icon: "text-[var(--color-weather-sun)]" } },
  },
});
const classes = hourly();
const minuteMs = 60 * 1000;
const hourMs = 60 * minuteMs;

interface HourlyForecastProps {
  reading: WeatherReading;
  now: number;
}

interface ForecastWindow {
  hourly: WeatherReading["hourly"];
  start: number;
}

function windowHours(forecast: ForecastWindow) {
  const { hourly, start } = forecast;
  const end = start + 12 * hourMs;
  const hours = new Map<number, WeatherReading["hourly"][number]>();
  for (const hour of hourly) {
    if (hour.timestamp > start && hour.timestamp <= end) hours.set(hour.timestamp, hour);
  }
  return [...hours.values()].sort((left, right) => left.timestamp - right.timestamp).slice(0, 12);
}

function hourFormat(timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "numeric",
      hour12: true,
      timeZoneName: "short",
    });
  } catch {
    return undefined;
  }
}

export function HourlyForecast(props: HourlyForecastProps) {
  const { reading, now } = props;
  const time = hourFormat(reading.timeZone);
  if (!time) return null;
  const localMinute = time.formatToParts(now).find(({ type }) => type === "minute")?.value;
  const start = now - (now % minuteMs) - Number(localMinute) * minuteMs;
  const hours = windowHours({ hourly: reading.hourly, start });
  if (!hours.length) return null;
  return (
    <ul data-slot="weather-hourly" aria-label="Next twelve hours" className={classes.row()}>
      {hours.map(({ timestamp, temperatureF, conditionCode, isDay }) => {
        const condition = describeCondition(conditionCode, isDay);
        const Icon = condition.icon ?? CircleHelpIcon;
        const parts = time.formatToParts(timestamp);
        const digits = parts.find(({ type }) => type === "hour")?.value;
        const period = parts.find(({ type }) => type === "dayPeriod")?.value;
        const zone = parts.find(({ type }) => type === "timeZoneName")?.value;
        return (
          <li key={timestamp} className={classes.hour()}>
            <time className={classes.time()} dateTime={new Date(timestamp).toISOString()}>
              {digits} {period}
              <span className="sr-only"> {zone}</span>
            </time>
            <Icon
              aria-hidden="true"
              className={classes.icon({ sunny: Icon === SunIcon })}
              strokeWidth={1.6}
            />
            <span className="sr-only">{condition.label}</span>
            <span className={classes.temperature()}>{Math.round(temperatureF)}°F</span>
          </li>
        );
      })}
    </ul>
  );
}
