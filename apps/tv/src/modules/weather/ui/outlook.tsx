import { InfoIcon } from "lucide-preact";
import { tv } from "tailwind-variants";
import { describeCondition } from "../conditions";
import { useWeather } from "../weather-query";
import { NextDays } from "./next-days";
import { Today } from "./today";

const outlook = tv({
  slots: {
    reading: [
      "mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 sm:mt-7",
      "lg:col-start-1 lg:row-start-2 lg:self-start",
    ],
    icon: "size-6 text-[var(--color-focus)] sm:size-8",
    temperature: "text-[length:var(--type-body)] font-semibold tabular-nums",
    condition: "text-[length:var(--type-caption)] text-[var(--color-muted)]",
    source: "inline-flex size-8 items-center justify-center text-[var(--color-muted)]",
    forecast: [
      "mt-6 grid w-full max-w-[45rem] gap-3 self-start p-4 sm:px-5",
      "rounded-[var(--radius-card)] border border-[var(--color-border)]",
      "bg-[rgba(var(--color-ink-rgb),0.88)]",
      "lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0",
    ],
  },
});
const classes = outlook();

export function Outlook() {
  const query = useWeather();
  if (!query.data) return null;
  const { temperatureF, conditionCode, isDay, today, nextDays } = query.data;
  const { icon: Icon, label } = describeCondition(conditionCode, isDay);
  const showToday = today?.length >= 2;
  const showNextDays = nextDays?.length > 0;
  return (
    <>
      <div class={classes.reading()}>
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
      {(showToday || showNextDays) && (
        <div class={classes.forecast()}>
          {showToday && <Today hours={today} />}
          {showNextDays && <NextDays days={nextDays} />}
        </div>
      )}
    </>
  );
}
