import type { ChartGuideLineStyle } from "@tanstack/charts";
import { lineY } from "@tanstack/charts/line";
import { Chart } from "@tanstack/charts/preact";
import { ruleX } from "@tanstack/charts/rule";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { defineChart } from "@tanstack/charts/scene";
import { text } from "@tanstack/charts/text";
import { useMemo } from "preact/hooks";
import { tv } from "tailwind-variants";
import { chartPaint } from "../../../design-tokens/chart-paint";
import type { WeatherReading } from "../weather-query";

const hourly = tv({
  slots: {
    legend: "mb-1 flex justify-end gap-4 text-sm text-[var(--color-muted)] sm:text-base",
    series: "inline-flex items-center gap-1.5",
    key: "w-4 border-t-2",
    plot: "w-full text-[var(--color-text)]",
  },
});
const classes = hourly();
const hourMs = 60 * 60 * 1000;
const offsets = Array.from({ length: 17 }, (_, index) => index - 4);
const tickOffsets = offsets.filter((offset) => offset % 2 === 0);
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
  const rows = offsets.map((offset) => ({
    offset,
    time: fullTime.format(hourAt(offset)),
    temperatureF: samples.get(hourAt(offset))?.temperatureF ?? null,
    humidityPercent: samples.get(hourAt(offset))?.humidityPercent ?? null,
  }));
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
  return { definition, rows, hasHumidity };
}

export function HourlyForecast(props: HourlyForecastProps) {
  const { hours, now, timeZone } = props;
  const currentHour = Math.floor(now / hourMs) * hourMs;
  const chart = useMemo(
    () => prepareChart(hours, currentHour, timeZone),
    [hours, currentHour, timeZone],
  );
  if (!chart) return null;
  const { definition, rows, hasHumidity } = chart;
  const label = hasHumidity
    ? "Hourly temperature and humidity forecast"
    : "Hourly temperature forecast";
  return (
    <section data-slot="weather-hourly" aria-label={label}>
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
      <div data-slot="weather-chart" class={classes.plot()}>
        <Chart
          definition={definition}
          height={184}
          initialWidth={736}
          ariaLabel={label}
          ariaDescription="Four previous hours, the current hour marked Now, and twelve next hours."
        />
      </div>
      <ul class="sr-only" aria-label="Hourly forecast values">
        {rows.map(({ offset, time, temperatureF, humidityPercent }) => (
          <li key={offset}>
            {time}
            {offset === 0 && ", current hour"}:{" "}
            {temperatureF === null ? "temperature unavailable" : `${Math.round(temperatureF)}°F`}
            {humidityPercent !== null && `, ${Math.round(humidityPercent)}% humidity`}
          </li>
        ))}
      </ul>
    </section>
  );
}
