import {
  CloudDrizzleIcon,
  CloudFogIcon,
  CloudIcon,
  CloudLightningIcon,
  CloudMoonIcon,
  CloudRainIcon,
  CloudSnowIcon,
  CloudSunIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";

interface NightCondition {
  icon: typeof SunIcon;
  label?: string;
}

interface Condition {
  codes: readonly number[];
  label: string;
  icon: typeof SunIcon;
  night?: NightCondition;
}

const conditions: readonly Condition[] = [
  { codes: [0], label: "Clear", icon: SunIcon, night: { icon: MoonIcon, label: "Clear night" } },
  { codes: [1], label: "Mostly clear", icon: CloudSunIcon, night: { icon: CloudMoonIcon } },
  { codes: [2], label: "Partly cloudy", icon: CloudSunIcon, night: { icon: CloudMoonIcon } },
  { codes: [3], label: "Overcast", icon: CloudIcon },
  { codes: [45, 48], label: "Fog", icon: CloudFogIcon },
  { codes: [51, 53, 55], label: "Drizzle", icon: CloudDrizzleIcon },
  { codes: [56, 57], label: "Freezing drizzle", icon: CloudDrizzleIcon },
  { codes: [61, 63, 65], label: "Rain", icon: CloudRainIcon },
  { codes: [66, 67], label: "Freezing rain", icon: CloudRainIcon },
  { codes: [71, 73, 75, 77], label: "Snow", icon: CloudSnowIcon },
  { codes: [80, 81, 82], label: "Rain showers", icon: CloudRainIcon },
  { codes: [85, 86], label: "Snow showers", icon: CloudSnowIcon },
  { codes: [95, 96, 99], label: "Thunderstorms", icon: CloudLightningIcon },
];

const conditionByCode = new Map(
  conditions.flatMap((condition) => condition.codes.map((code) => [code, condition] as const)),
);

export function describeCondition(code: number | undefined, isDay: boolean | undefined) {
  const condition = code === undefined ? undefined : conditionByCode.get(code);
  const night = isDay === false ? condition?.night : undefined;
  const missingDaylight = isDay === undefined && condition?.night !== undefined;
  return {
    icon: missingDaylight ? undefined : (night?.icon ?? condition?.icon),
    label: night?.label ?? condition?.label ?? "Unknown conditions",
  };
}
