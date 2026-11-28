import { areaY } from "@tanstack/charts/area";
import { lineY } from "@tanstack/charts/line";
import { Chart } from "@tanstack/charts/preact";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { defineChart } from "@tanstack/charts/scene";
import { useMemo } from "preact/hooks";
import { tv } from "tailwind-variants";
import { Text } from "../../../components/typography/typography";
import { chartPaint } from "../../../design-tokens/chart-paint";
import { describeCondition } from "../conditions";
import type { WeatherReading } from "../weather-query";

const chart = tv({
  slots: {
    plot: "mb-2 mt-1 w-full [&_text]:fill-[var(--color-muted)]",
    hours: "grid grid-cols-4 text-center text-sm sm:text-base",
    hour: "flex min-w-0 flex-col items-center gap-1",
    reading: "inline-flex items-center gap-1.5 font-semibold tabular-nums",
    icon: "size-4 text-[var(--color-focus)] sm:size-5",
    time: "text-[var(--color-muted)]",
  },
});
const classes = chart();
const checkpoints = [3, 9, 15, 21];
const dayHours = Array.from({ length: 24 }, (_, hour) => hour);
const hourFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  hour: "numeric",
  hour12: true,
});

interface TodayProps {
  hours: WeatherReading["today"];
}

function prepareChart(hours: TodayProps["hours"]) {
  const samples = new Map(hours.map((sample) => [sample.hour, sample]));
  const rows = dayHours.map((hour) => ({
    hour,
    temperatureF: samples.get(hour)?.temperatureF ?? null,
  }));
  const temperatures = hours.map(({ temperatureF }) => temperatureF);
  const low = Math.min(...temperatures);
  const high = Math.max(...temperatures);
  const padding = Math.max(2, (10 - (high - low)) / 2);
  const floor = low - padding;
  const marks = [
    areaY(rows, {
      id: "temperature-fill",
      x: "hour",
      y1: floor,
      y2: "temperatureF",
      fill: chartPaint.temperature,
      fillOpacity: 0.15,
    }),
    lineY(rows, {
      id: "temperature-line",
      x: "hour",
      y: "temperatureF",
      stroke: chartPaint.temperature,
      strokeWidth: 2.75,
    }),
  ];
  const definition = defineChart(
    ({ width }) => ({
      marks,
      scales: {
        x: {
          scale: scaleLinear().domain([-0.5, 23.5]),
          axis: {
            line: { stroke: chartPaint.grid },
            ticks: {
              values: dayHours,
              size: 3,
              line: { stroke: chartPaint.grid },
              format: (hour: number) => String(hour).padStart(2, "0"),
            },
            tickLabels: {
              thin: false,
              fontSize: width < 320 ? 10 : width < 460 ? 12 : width < 950 ? 14 : 18,
              rotate: width < 390 ? 90 : 0,
            },
          },
        },
        y: {
          scale: scaleLinear().domain([floor, high + padding]),
          side: "right",
          grid: { stroke: chartPaint.grid, strokeOpacity: 0.55 },
          axis: {
            line: false,
            ticks: { count: 3, line: false, format: (value: number) => `${value}°` },
            tickLabels: { fontSize: width < 460 ? 11 : 14 },
          },
        },
      },
      margin: { left: 0 },
    }),
    { pointer: false, keyboard: false },
  );
  const description = `Temperature range: ${Math.round(low)} to ${Math.round(high)} degrees Fahrenheit`;
  return { definition, description, samples };
}

export function Today(props: TodayProps) {
  const { hours } = props;
  const { definition, description, samples } = useMemo(() => prepareChart(hours), [hours]);

  return (
    <section aria-labelledby="weather-today">
      <Text as="h2" size="caption" class="font-semibold" id="weather-today">
        Today’s forecast
      </Text>
      <Chart
        className={classes.plot()}
        definition={definition}
        height={128}
        initialWidth={640}
        ariaLabel="Hourly temperatures for today in degrees Fahrenheit"
        ariaDescription={description}
      />
      <ul class={classes.hours()} aria-label="Temperatures and conditions by time">
        {checkpoints.map((hour) => {
          const sample = samples.get(hour);
          const time = hourFormat.format(Date.UTC(2000, 0, 1, hour));
          const condition = sample && describeCondition(sample.conditionCode, sample.isDay);
          const Icon = condition?.icon;
          return (
            <li key={hour} class={classes.hour()}>
              <span class={classes.time()}>{time}</span>
              {sample && condition && (
                <span class={classes.reading()} title={condition.label}>
                  {Icon && <Icon aria-hidden="true" class={classes.icon()} />}
                  <span class="sr-only">{condition.label}, </span>
                  {Math.round(sample.temperatureF)}°
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
