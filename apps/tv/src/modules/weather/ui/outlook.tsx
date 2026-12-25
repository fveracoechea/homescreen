import { useQuery } from "@tanstack/react-query";
import { CircleHelpIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import { queryOptions } from "../query-options/main";
import { describeCondition } from "./conditions";
import { HourlyForecast } from "./hourly";

const current = tv({
  slots: {
    root: "col-start-2 row-start-1 flex items-center justify-self-end gap-6",
    icon: "size-[var(--weather-current-icon)] shrink-0 text-[var(--color-weather-sun)]",
    temperature: "text-[length:var(--type-weather-current)] font-light leading-none tracking-tight",
    condition: "mt-2 text-[length:var(--type-welcome-caption)]",
  },
})();

interface ForecastProps {
  now: number;
}

export function Forecast(props: ForecastProps) {
  const { now } = props;
  const query = useQuery(queryOptions.forecast());
  const reading = query.data;
  if (!reading) return null;
  const condition = describeCondition(reading.conditionCode, reading.isDay);
  const Icon = condition.icon ?? CircleHelpIcon;
  return (
    <>
      <section data-slot="weather-current" className={current.root()} aria-label="Current weather">
        <Icon aria-hidden="true" className={current.icon()} strokeWidth={1.4} />
        <div>
          <div className={current.temperature()}>{Math.round(reading.temperatureF)}°F</div>
          <p className={current.condition()}>{condition.label}</p>
        </div>
      </section>
      <HourlyForecast reading={reading} now={now} />
    </>
  );
}
