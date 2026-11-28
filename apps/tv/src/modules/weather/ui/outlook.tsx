import { InfoIcon } from "lucide-preact";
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
    source: "inline-flex size-8 items-center justify-center text-[var(--color-muted)]",
    forecast: "mt-4 grid gap-6",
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
      <a
        class={classes.source()}
        href="https://open-meteo.com/en/licence"
        target="_blank"
        rel="noreferrer"
        aria-label="Open-Meteo weather source and licence"
        title="Open-Meteo • CC BY 4.0"
      >
        <InfoIcon class="size-4" aria-hidden="true" />
      </a>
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
