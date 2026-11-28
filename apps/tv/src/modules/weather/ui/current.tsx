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
} from "lucide-preact";
import { tv } from "tailwind-variants";
import { useCurrentWeather } from "../current-weather";

const widget = tv({
  slots: {
    root: "mt-5 sm:mt-7",
    reading: "flex flex-wrap items-center gap-x-3 gap-y-1",
    icon: "size-6 text-[var(--color-focus)] sm:size-8",
    temperature: "text-[length:var(--type-body)] font-semibold tabular-nums",
    condition: "text-[length:var(--type-caption)] text-[var(--color-muted)]",
    credit: ["text-sm text-[var(--color-muted)] underline", "decoration-current/50"],
  },
});
const classes = widget();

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

export function Current() {
  const query = useCurrentWeather();
  if (query.isError || !query.data) return null;
  const { temperatureF, conditionCode, isDay } = query.data;
  const current = conditions.find(({ codes }) => codes.includes(conditionCode));
  if (!current) return null;
  const night = isDay ? undefined : current.night;
  const Icon = night?.icon ?? current.icon;
  return (
    <div class={classes.root()}>
      <div class={classes.reading()}>
        <Icon aria-hidden="true" class={classes.icon()} />
        <span class={classes.temperature()}>{Math.round(temperatureF)}°F</span>
        <span class={classes.condition()}>{night?.label ?? current.label}</span>
      </div>
      <a class={classes.credit()} href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Weather data by Open-Meteo
      </a>
    </div>
  );
}
