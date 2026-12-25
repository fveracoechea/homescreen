import {
  CircleHelpIcon,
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
  type LucideIcon,
} from "lucide-react";

interface ConditionGlyph {
  icon: LucideIcon;
  color: string;
}

interface NightCondition extends ConditionGlyph {
  label?: string;
}

interface Condition extends ConditionGlyph {
  codes: readonly number[];
  label: string;
  night?: NightCondition;
}

const cloud = "text-[var(--color-weather-cloud)]";
const moon = "text-[var(--color-weather-moon)]";
const rain = "text-[var(--color-weather-rain)]";
const snow = "text-[var(--color-weather-snow)]";

const conditions: readonly Condition[] = [
  {
    codes: [0],
    label: "Clear",
    icon: SunIcon,
    color: "text-[var(--color-weather-sun)]",
    night: { icon: MoonIcon, color: moon, label: "Clear night" },
  },
  {
    codes: [1],
    label: "Mostly clear",
    icon: CloudSunIcon,
    color: cloud,
    night: { icon: CloudMoonIcon, color: moon },
  },
  {
    codes: [2],
    label: "Partly cloudy",
    icon: CloudSunIcon,
    color: cloud,
    night: { icon: CloudMoonIcon, color: moon },
  },
  { codes: [3], label: "Overcast", icon: CloudIcon, color: cloud },
  { codes: [45, 48], label: "Fog", icon: CloudFogIcon, color: "text-[var(--color-muted)]" },
  { codes: [51, 53, 55], label: "Drizzle", icon: CloudDrizzleIcon, color: rain },
  { codes: [56, 57], label: "Freezing drizzle", icon: CloudDrizzleIcon, color: rain },
  { codes: [61, 63, 65], label: "Rain", icon: CloudRainIcon, color: rain },
  { codes: [66, 67], label: "Freezing rain", icon: CloudRainIcon, color: rain },
  { codes: [71, 73, 75, 77], label: "Snow", icon: CloudSnowIcon, color: snow },
  { codes: [80, 81, 82], label: "Rain showers", icon: CloudRainIcon, color: rain },
  { codes: [85, 86], label: "Snow showers", icon: CloudSnowIcon, color: snow },
  {
    codes: [95, 96, 99],
    label: "Thunderstorms",
    icon: CloudLightningIcon,
    color: "text-[var(--color-weather-thunder)]",
  },
];

const conditionByCode = new Map(
  conditions.flatMap((condition) => condition.codes.map((code) => [code, condition] as const)),
);

export function describeCondition(code: number | undefined, isDay: boolean | undefined) {
  const condition = code === undefined ? undefined : conditionByCode.get(code);
  if (!condition) return { icon: CircleHelpIcon, label: "Unknown conditions" };
  if (isDay === undefined && condition.night) {
    return { icon: CircleHelpIcon, label: condition.label };
  }
  const {
    icon,
    color,
    label = condition.label,
  } = isDay === false ? (condition.night ?? condition) : condition;
  return {
    icon,
    color,
    label,
  };
}
