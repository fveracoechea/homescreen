import { CircleHelpIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { describeCondition, type WeatherReading } from "../../../modules/weather/main";

export interface Sample {
  time: string;
  temp: number;
  humidity: number | null;
  Icon: LucideIcon;
  label: string;
}

export interface Day {
  day: string;
  high: number;
  low: number;
  Icon: LucideIcon;
  label: string;
}

export interface PrototypeProps {
  clock: string;
  period: string;
  date: string;
  current: Sample;
  hours: Sample[];
  days: Day[];
  children: ReactNode;
}

const hour = 3600000;
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });

function condition(code: number | undefined, daylight = true) {
  const { label, icon } = describeCondition(code ?? -1, daylight);
  return { label, Icon: icon ?? CircleHelpIcon };
}

export function forecast(reading: WeatherReading, now: number) {
  const time = new Intl.DateTimeFormat("en-US", { timeZone: reading.timeZone, hour: "numeric" });
  const start = Math.floor(now / hour) * hour;
  const current = {
    time: "Now",
    temp: Math.round(reading.temperatureF),
    humidity: reading.hourly.find((row) => row.timestamp === start)?.humidityPercent ?? null,
    ...condition(reading.conditionCode, reading.isDay),
  };
  const hours = reading.hourly
    .filter((row) => row.timestamp > start && row.timestamp <= start + 12 * hour)
    .map((row) => ({
      time: time.format(row.timestamp),
      temp: Math.round(row.temperatureF),
      humidity: row.humidityPercent,
      ...condition(row.conditionCode, row.isDay),
    }));
  const days = reading.nextDays.map((row) => ({
    day: weekday.format(new Date(row.date)),
    high: Math.round(row.highF),
    low: Math.round(row.lowF),
    ...condition(row.conditionCode),
  }));
  return { current, hours, days };
}

export function sampleReading(now: number): WeatherReading {
  const start = Math.floor(now / hour) * hour;
  const hourly = [68, 69, 70, 71, 69, 67, 66, 65, 64, 63, 62, 61, 60].map((temperatureF, index) => {
    const timestamp = start + index * hour;
    const localHour = new Date(timestamp).getHours();
    return {
      timestamp,
      temperatureF,
      humidityPercent: 52 + index * 2,
      isDay: localHour >= 7 && localHour < 19,
      conditionCode: [2, 2, 3, 3, 61, 61, 51, 3, 2, 1, 0, 0, 0][index] ?? 0,
    };
  });
  const nextDays = [71, 74, 73, 65, 67, 72, 78].map((highF, index) => ({
    highF,
    lowF: highF - 12 - index,
    conditionCode: [2, 0, 3, 61, 80, 1, 0][index] ?? 0,
    date: new Date(now + (index + 1) * 24 * hour).toISOString().slice(0, 10),
  }));
  return {
    hourly,
    nextDays,
    temperatureF: 68,
    conditionCode: 2,
    isDay: hourly[0]?.isDay ?? true,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}
