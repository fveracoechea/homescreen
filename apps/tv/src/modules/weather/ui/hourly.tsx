import type { ChartGuideLineStyle, ChartScene } from "@tanstack/charts";
import { lineY } from "@tanstack/charts/line";
import { Chart } from "@tanstack/charts/react";
import { ruleX } from "@tanstack/charts/rule";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { defineChart } from "@tanstack/charts/scene";
import { text } from "@tanstack/charts/text";
import { SunIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { tv } from "tailwind-variants";
import { chartPaint } from "../../../design-tokens/chart-paint";
import type { WeatherReading } from "../query-options/main";
import { describeCondition } from "./conditions";

const hourly = tv({
  slots: {
    current: "mb-1 flex flex-wrap items-center gap-x-2 gap-y-1",
    currentIcon: "size-5 text-[var(--color-focus)] sm:size-6",
    temperature: "text-[length:var(--type-caption)] font-semibold tabular-nums",
    currentCondition: [
      "text-[length:var(--type-caption)] font-normal",
      "text-[var(--color-muted)]",
    ],
    legend: [
      "mt-2 flex flex-wrap gap-x-4 gap-y-1",
      "text-sm text-[var(--color-muted)] sm:text-base",
    ],
    series: "inline-flex items-center gap-1.5",
    key: "w-4 border-t-2",
    plot: "w-full text-[var(--color-text)]",
    conditions: "relative h-5 text-[var(--color-focus)] xl:h-6",
    condition: "absolute size-3.5 -translate-x-1/2 sm:size-4 xl:size-5",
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
const humidityTicks = [0, 25, 50, 75, 100];
const laneCount = humidityTicks.length - 1;
const chartHeight = 248;
const humidityDash = "5 4";
const dottedGrid: ChartGuideLineStyle = {
  stroke: chartPaint.grid,
  strokeOpacity: 0.75,
  strokeDasharray: "1 4",
  lineCap: "round",
};

interface HourlyForecastProps {
  reading: WeatherReading;
  now: number;
}

function CurrentConditions(
  props: Pick<WeatherReading, "temperatureF" | "conditionCode" | "isDay">,
) {
  const { temperatureF, conditionCode, isDay } = props;
  const { icon: Icon, label } = describeCondition(conditionCode, isDay);
  return (
    <h2 data-slot="weather-current" className={classes.current()}>
      {Icon && <Icon aria-hidden="true" className={classes.currentIcon()} />}
      <span className={classes.temperature()}>{Math.round(temperatureF)}°F</span>{" "}
      <span className={classes.currentCondition()}>{label}</span>
    </h2>
  );
}

function prepareChart(hours: WeatherReading["hourly"], currentHour: number, timeZone: string) {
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
  const bottom = Math.floor(low - padding);
  const laneSize = Math.ceil((high + padding - bottom) / laneCount);
  const top = bottom + laneCount * laneSize;
  const temperatureTicks = humidityTicks.map((_, index) => bottom + index * laneSize);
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
    text([{ offset: 0, top }], {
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
            scale: scaleLinear().domain([bottom, top]),
            grid: dottedGrid,
            axis: {
              line: false,
              ticks: {
                values: temperatureTicks,
                line: false,
                format: (value: number) => `${value}°`,
              },
              tickLabels,
            },
          },
          humidity: {
            channel: "y",
            side: "right",
            scale: scaleLinear().domain([0, 100]),
            axis: hasHumidity && {
              line: false,
              ticks: { values: humidityTicks, line: false, format: (value: number) => `${value}%` },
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
  const { reading, now } = props;
  const { hourly: hours, timeZone, temperatureF, conditionCode, isDay } = reading;
  const currentHour = Math.floor(now / hourMs) * hourMs;
  const chart = useMemo(
    () => (hours?.length ? prepareChart(hours, currentHour, timeZone) : undefined),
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
  const currentConditions = (
    <CurrentConditions temperatureF={temperatureF} conditionCode={conditionCode} isDay={isDay} />
  );
  if (!chart) return currentConditions;
  const { definition, rows, tickRows, hasConditions, hasHumidity } = chart;
  const label = hasHumidity
    ? "Hourly temperature and humidity forecast"
    : "Hourly temperature forecast";
  return (
    <section data-slot="weather-hourly" aria-label={label}>
      {currentConditions}
      <div data-slot="weather-chart" className={classes.plot()}>
        <Chart
          definition={definition}
          height={chartHeight}
          initialWidth={736}
          {...(hasConditions ? { onRender: updateTickPositions } : {})}
          ariaLabel={label}
          ariaDescription="Four previous hours, the current hour marked Now, and twelve next hours."
        />
      </div>
      {hasConditions && (
        <div
          data-slot="weather-hourly-conditions"
          className={classes.conditions()}
          aria-hidden="true"
        >
          {tickRows.map(({ offset, condition }, index) => {
            const Icon = condition?.icon;
            const left = tickPositions[index];
            if (!Icon || left === undefined) return null;
            return (
              <span
                key={offset}
                title={condition.label}
                className={classes.condition({ sunny: Icon === SunIcon })}
                style={{ left }}
              >
                <Icon className="size-full" />
              </span>
            );
          })}
        </div>
      )}
      <div data-slot="weather-chart-legend" className={classes.legend()}>
        <span className={classes.series()}>
          <span className={classes.key()} style={{ borderColor: chartPaint.temperature }} />
          Temperature °F
        </span>
        {hasHumidity && (
          <span className={classes.series()}>
            <span
              className={classes.key({ class: "border-dashed" })}
              style={{ borderColor: chartPaint.humidity }}
            />
            Humidity %
          </span>
        )}
      </div>
      <ul className="sr-only" aria-label="Hourly forecast values">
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
