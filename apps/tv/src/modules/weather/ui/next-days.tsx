import { tv } from "tailwind-variants";
import { describeCondition } from "../conditions";
import type { WeatherReading } from "../weather-query";

const week = tv({
  slots: {
    days: "grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-7",
    day: "flex min-w-0 flex-col items-center gap-1 text-center text-sm xl:text-base",
    icon: "size-5 text-[var(--color-focus)] xl:size-6",
    temperatures: "flex flex-wrap justify-center gap-x-1 tabular-nums",
    low: "text-[var(--color-muted)]",
  },
});
const classes = week();
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

interface NextDaysProps {
  days: WeatherReading["nextDays"];
}

export function NextDays(props: NextDaysProps) {
  const { days } = props;
  return (
    <section data-slot="weather-next-days" aria-label="Upcoming daily forecast">
      <ul data-slot="weather-daily-list" class={classes.days()}>
        {days.map(({ date, highF, lowF, conditionCode }) => {
          const { icon: Icon, label } = describeCondition(conditionCode, true);
          const day = new Date(date);
          return (
            <li key={date} data-slot="weather-day" class={classes.day()}>
              <time dateTime={date} aria-label={fullDate.format(day)}>
                {weekday.format(day)}
              </time>
              <span class={classes.icon()} title={label}>
                {Icon && <Icon aria-hidden="true" class="size-full" />}
                <span class="sr-only">{label}</span>
              </span>
              <span class={classes.temperatures()}>
                <strong>
                  <span class="sr-only">High </span>
                  {Math.round(highF)}°
                </strong>
                <span class={classes.low()}>
                  <span class="sr-only">Low </span>
                  {Math.round(lowF)}°
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
