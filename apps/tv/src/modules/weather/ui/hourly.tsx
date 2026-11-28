import type { ChartGuideLineStyle, ChartScene } from "@tanstack/charts";
import { lineY } from "@tanstack/charts/line";
import { Chart } from "@tanstack/charts/preact";
import { ruleX } from "@tanstack/charts/rule";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { defineChart } from "@tanstack/charts/scene";
import { text } from "@tanstack/charts/text";
import { SunIcon } from "lucide-preact";
import { useCallback, useMemo, useState } from "preact/hooks";
import { tv } from "tailwind-variants";
import { chartPaint } from "../../../design-tokens/chart-paint";
import { describeCondition } from "../conditions";
import type { WeatherReading } from "../weather-query";

const hourly = tv({
  slots: {
    header: "mb-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1",
    title: "text-sm font-semibold sm:text-base",
    legend: "ml-auto flex gap-4 text-sm text-[var(--color-muted)] sm:text-base",
    series: "inline-flex items-center gap-1.5",
    key: "w-4 border-t-2",
    plot: "w-full text-[var(--color-text)]",
    conditions: "relative h-5 text-[var(--color-focus)] sm:h-6 xl:h-7",
    condition: "absolute size-4 -translate-x-1/2 sm:size-5 xl:size-6",
  },
  variants: {
    sunny: {
      true: { condition: "text-[var(--color-weather-sun)]" },
    },
  },
});
const classes = hourly();
const hourMs = 60 * 60 * 1000;
const offsets = Array.from({ length: 17 }, (_, index) => index - 4);
const humidityDash = "5 4";
const dottedGrid: ChartGuideLineStyle = {
  stroke: chartPaint.grid,
  strokeOpacity: 0.75,
  strokeDasharray: "1 4",
  lineCap: "round",
};

interface HourlyForecastProps {
  hours: WeatherReading["hourly"];
  now: number;
  timeZone: string;
}

function prepareChart(hours: HourlyForecastProps["hours"], currentHour: number, timeZone: string) {
  const samples = new Map(hours.map((sample) => [sample.timestamp, sample]));
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hour12: true });
  const fullTime = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "numeric",
    hour12: true,
    timeZoneName: "short",
  });
  const hourAt = (offset: number) => currentHour + offset * hourMs;
  const formatTick = (offset: number) =>
    time.format(hourAt(offset)).replace(/\s/g, "").toLowerCase();
  const rows = offsets.map((offset) => {
    const timestamp = hourAt(offset);
    const sample = samples.get(timestamp);
    const condition =
      sample?.conditionCode !== undefined && sample.isDay !== undefined
        ? describeCondition(sample.conditionCode, sample.isDay)
        : undefined;
    return {
      offset,
      time: fullTime.format(timestamp),
      temperatureF: sample?.temperatureF ?? null,
      humidityPercent: sample?.humidityPercent ?? null,
      condition,
    };
  });
  const tickRows = rows.filter(({ offset }) => offset % 2 === 0);
  const tickOffsets = tickRows.map(({ offset }) => offset);
  const hasConditions = tickRows.some(({ condition }) => condition?.icon);
  const temperatures = rows.flatMap(({ temperatureF }) =>
    temperatureF === null ? [] : [temperatureF],
  );
  if (temperatures.length === 0) return;
  const low = Math.min(...temperatures);
  const high = Math.max(...temperatures);
  const padding = Math.max(3, (12 - (high - low)) / 2);
  const hasHumidity = rows.some(({ humidityPercent }) => humidityPercent !== null);
  const marks = [
    ruleX([0], { id: "current-hour", stroke: chartPaint.currentHour, strokeOpacity: 0.65 }),
    lineY(rows, {
      id: "temperature",
      x: "offset",
      y: "temperatureF",
      stroke: chartPaint.temperature,
      strokeWidth: 2.5,
    }),
    lineY(rows, {
      id: "humidity",
      x: "offset",
      y: "humidityPercent",
      yScale: "humidity",
      stroke: chartPaint.humidity,
      strokeDasharray: humidityDash,
      strokeWidth: 2,
    }),
    text([{ offset: 0, top: high + padding }], {
      id: "now-label",
      x: "offset",
      y: "top",
      text: () => "Now",
      anchor: "start",
      dx: 6,
      dy: 12,
      fontSize: 15,
      fontWeight: 600,
      fill: chartPaint.currentHour,
    }),
  ];
  const definition = defineChart(
    ({ width }) => {
      const fontSize = width < 460 ? 14 : width < 825 ? 16 : 20;
      const rotate = width < 460 ? -65 : width < 540 ? -30 : 0;
      const tickLabels = { fontSize, opacity: 1 };
      return {
        marks,
        scales: {
          x: {
            scale: scaleLinear().domain([-4.35, 12.35]),
            grid: dottedGrid,
            axis: {
              line: { stroke: chartPaint.grid },
              ticks: { values: tickOffsets, size: 3, format: formatTick },
              tickLabels: { ...tickLabels, thin: false, rotate },
            },
          },
          y: {
            scale: scaleLinear().domain([low - padding, high + padding]),
            grid: dottedGrid,
            axis: {
              line: false,
              ticks: { count: 3, line: false, format: (value: number) => `${value}°` },
              tickLabels,
            },
          },
          humidity: {
            channel: "y",
            side: "right",
            scale: scaleLinear().domain([0, 100]),
            axis: hasHumidity && {
              line: false,
              ticks: { values: [0, 50, 100], line: false, format: (value: number) => `${value}%` },
              tickLabels,
            },
          },
        },
      };
    },
    { pointer: false, keyboard: false },
  );
  return { definition, rows, tickRows, hasConditions, hasHumidity };
}

export function HourlyForecast(props: HourlyForecastProps) {
  const { hours, now, timeZone } = props;
  const currentHour = Math.floor(now / hourMs) * hourMs;
  const chart = useMemo(
    () => prepareChart(hours, currentHour, timeZone),
    [hours, currentHour, timeZone],
  );
  const [tickPositions, setTickPositions] = useState<readonly number[]>([]);
  const updateTickPositions = useCallback(({ scene }: { scene: Pick<ChartScene, "scales"> }) => {
    const positions = scene.scales.x?.ticks.map(({ position }) => position);
    if (!positions) return;
    setTickPositions((previous) =>
      previous.length === positions.length &&
      positions.every((position, index) => position === previous[index])
        ? previous
        : positions,
    );
  }, []);
  if (!chart) return null;
  const { definition, rows, tickRows, hasConditions, hasHumidity } = chart;
  const label = hasHumidity
    ? "Hourly temperature and humidity forecast"
    : "Hourly temperature forecast";
  return (
    <section data-slot="weather-hourly" aria-labelledby="hourly-forecast-heading">
      <div class={classes.header()}>
        <h2 id="hourly-forecast-heading" class={classes.title()}>
          Hourly forecast
        </h2>
        <div data-slot="weather-chart-legend" class={classes.legend()}>
          <span class={classes.series()}>
            <span class={classes.key()} style={{ borderColor: chartPaint.temperature }} />
            Temperature °F
          </span>
          {hasHumidity && (
            <span class={classes.series()}>
              <span
                class={classes.key({ class: "border-dashed" })}
                style={{ borderColor: chartPaint.humidity }}
              />
              Humidity %
            </span>
          )}
        </div>
      </div>
      <div data-slot="weather-chart" class={classes.plot()}>
        <Chart
          definition={definition}
          height={184}
          initialWidth={736}
          {...(hasConditions ? { onRender: updateTickPositions } : {})}
          ariaLabel={label}
          ariaDescription="Four previous hours, the current hour marked Now, and twelve next hours."
        />
      </div>
      {hasConditions && (
        <div data-slot="weather-hourly-conditions" class={classes.conditions()} aria-hidden="true">
          {tickRows.map(({ offset, condition }, index) => {
            const Icon = condition?.icon;
            const left = tickPositions[index];
            if (!Icon || left === undefined) return null;
            return (
              <span
                key={offset}
                title={condition.label}
                class={classes.condition({ sunny: Icon === SunIcon })}
                style={{ left }}
              >
                <Icon class="size-full" />
              </span>
            );
          })}
        </div>
      )}
      <ul class="sr-only" aria-label="Hourly forecast values">
        {rows.map(({ offset, time, temperatureF, humidityPercent, condition }) => (
          <li key={offset}>
            {time}
            {offset === 0 && ", current hour"}:{" "}
            {temperatureF === null ? "temperature unavailable" : `${Math.round(temperatureF)}°F`}
            {humidityPercent !== null && `, ${Math.round(humidityPercent)}% humidity`}
            {condition?.icon && `, ${condition.label}`}
          </li>
        ))}
      </ul>
    </section>
  );
}
