import { tv } from "tailwind-variants";
import { describeCondition } from "../conditions";
import { useWeather } from "../weather-query";
import { NextDays } from "./next-days";
import { HourlyForecast } from "./hourly";

const outlook = tv({
  slots: {
    reading: "flex flex-wrap items-center gap-x-2 gap-y-1",
    icon: "size-5 text-[var(--color-focus)] sm:size-6",
    temperature: "text-[length:var(--type-caption)] font-semibold tabular-nums",
    condition: "text-[length:var(--type-caption)] text-[var(--color-muted)]",
    forecast: "mt-4 grid gap-8 sm:gap-10",
  },
});
const classes = outlook();

export function CurrentConditions() {
  const query = useWeather();
  if (!query.data) return null;
  const { temperatureF, conditionCode, isDay } = query.data;
  const { icon: Icon, label } = describeCondition(conditionCode, isDay);
  return (
    <div data-slot="weather-current" class={classes.reading()}>
      {Icon && <Icon aria-hidden="true" class={classes.icon()} />}
      <span class={classes.temperature()}>{Math.round(temperatureF)}°F</span>
      <span class={classes.condition()}>{label}</span>
    </div>
  );
}

interface ForecastProps {
  now: number;
}

export function Forecast(props: ForecastProps) {
  const { now } = props;
  const query = useWeather();
  if (!query.data) return null;
  const { hourly, nextDays, timeZone } = query.data;
  const showHourly = hourly?.length > 0;
  const showNextDays = nextDays?.length > 0;
  if (!showHourly && !showNextDays) return null;
  return (
    <div data-slot="weather-forecast" class={classes.forecast()}>
      {showHourly && <HourlyForecast hours={hourly} now={now} timeZone={timeZone} />}
      {showNextDays && <NextDays days={nextDays} />}
    </div>
  );
}
