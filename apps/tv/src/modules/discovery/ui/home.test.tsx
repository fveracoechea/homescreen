import "../../../testing/dom";
import { expect, spyOn, test, vi } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { createFileHistory } from "../../../lib/file-history";
import { createTvRouter } from "../../../router";
import { discoveryRpcResponse, weatherRpcResponse } from "../../../testing/media-fixtures";

async function settle() {
  await act(async () => {
    await Bun.sleep(20);
  });
}

function advanceClock(milliseconds: number) {
  return act(async () => {
    vi.advanceTimersByTime(milliseconds);
  });
}

interface WelcomeFixture {
  weatherExit?: unknown;
  onWeather?: () => void;
  recommendationsUnavailable?: boolean;
}

async function mount(fixture: WelcomeFixture = {}) {
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        const weather = await weatherRpcResponse(request, fixture.weatherExit);
        if (weather) {
          fixture.onWeather?.();
          return weather;
        }
        if (fixture.recommendationsUnavailable) return new Response(null, { status: 503 });
        const rail = { source: "live", items: [] };
        return request.method === "POST"
          ? discoveryRpcResponse(request, rail)
          : Response.json(rail);
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const client = new QueryClient();
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const history = createFileHistory();
  const router = createTvRouter(client, history);
  document.body.append(root);
  await act(async () =>
    rootView.render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return {
    root,
    async dispose() {
      await act(async () => rootView.unmount());
      history.destroy();
      client.clear();
      wire.mockRestore();
      await browser.happyDOM.close();
    },
  };
}

function checkWelcomeLayout(welcome: Element) {
  expect(welcome.querySelector("h1.sr-only")?.textContent).toBe("Home");
  expect(welcome.querySelector("time")?.textContent).toBe("6:53 AM");
  expect(welcome.querySelector('[data-slot="home-date"]')?.textContent).toBe(
    "Saturday, November 28",
  );
  const timeAndDate = welcome.querySelector('[data-slot="home-time-and-date"]');
  const forecast = timeAndDate?.nextElementSibling;
  expect(forecast?.getAttribute("data-slot")).toBe("weather-forecast");
  expect(welcome.querySelectorAll('[data-slot="weather-current"]')).toHaveLength(1);
  const conditions = forecast?.querySelector('h2[data-slot="weather-current"]');
  expect(conditions?.textContent).toBe("51°F Partly cloudy");
  expect(conditions?.nextElementSibling?.getAttribute("data-slot")).toBe("weather-chart");
  expect(conditions?.querySelector("a")).toBeNull();
}

function checkForecastGuides(hourly: Element) {
  const axisLabels = [...hourly.querySelectorAll("svg text")].filter(
    (node) => node.textContent !== "Now",
  );
  expect(axisLabels.every((label) => label.getAttribute("opacity") === "1")).toBe(true);
  expect(axisLabels.every((label) => Number(label.getAttribute("font-size")) >= 16)).toBe(true);

  const gridLines = [...hourly.querySelectorAll(".ts-chart__grid line")];
  const vertical = gridLines.filter((line) => line.getAttribute("x1") === line.getAttribute("x2"));
  const horizontal = gridLines.filter(
    (line) => line.getAttribute("y1") === line.getAttribute("y2"),
  );
  expect(vertical).toHaveLength(9);
  expect(horizontal).toHaveLength(5);
  expect(
    axisLabels.map((label) => label.textContent).filter((label) => label?.endsWith("%")),
  ).toEqual(["0%", "25%", "50%", "75%", "100%"]);
  expect(gridLines.every((line) => line.getAttribute("stroke-dasharray") === "1 4")).toBe(true);
  expect(gridLines.every((line) => line.getAttribute("stroke-linecap") === "round")).toBe(true);
}

function checkForecastLegend(hourly: Element) {
  const conditionRow = hourly.querySelector('[data-slot="weather-chart"]')?.nextElementSibling;
  expect(conditionRow?.getAttribute("data-slot")).toBe("weather-hourly-conditions");
  const legend = conditionRow?.nextElementSibling;
  expect(legend?.getAttribute("data-slot")).toBe("weather-chart-legend");
  expect(legend?.textContent).toContain("Temperature °F");
  expect(legend?.textContent).toContain("Humidity %");
}

test("Home shows the rolling forecast below the clock and date", async () => {
  const now = new Date(2026, 10, 28, 6, 53).getTime();
  const clock = spyOn(Date, "now").mockReturnValue(now);
  const firstHour = new Date(2026, 10, 28, 1).getTime();
  const hour = 60 * 60 * 1000;
  let requests = 0;
  const page = await mount({
    weatherExit: {
      _tag: "Success",
      value: {
        weather: {
          temperatureF: 51.4,
          conditionCode: 2,
          isDay: true,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          hourly: Array.from({ length: 19 }, (_, index) => ({
            timestamp: firstHour + index * hour,
            temperatureF: 42 + index,
            humidityPercent: index === 2 ? null : 80 - index,
            conditionCode: [undefined, 0, 3, 61, undefined, 2, undefined, 0][index],
            isDay: index >= 5,
          })),
          nextDays: [{ date: "2026-11-29", highF: 58, lowF: 42, conditionCode: 61 }],
        },
      },
    },
    onWeather: () => {
      requests += 1;
    },
  });
  try {
    await settle();
    const welcome = page.root.querySelector('[data-slot="home-welcome"]');
    if (!welcome) throw new Error("Home welcome is missing");
    checkWelcomeLayout(welcome);
    expect(welcome.querySelector('[data-slot="weather-next-days"]')).toBeNull();
    const hourly = welcome.querySelector('[data-slot="weather-hourly"]');
    if (!hourly) throw new Error("Hourly forecast is missing");
    const labels = () => [...hourly.querySelectorAll("svg text")].map((node) => node.textContent);
    const hours = () => labels().filter((label) => /^\d{1,2}[ap]m$/.test(label ?? ""));
    expect(hours()).toEqual(["2am", "4am", "6am", "8am", "10am", "12pm", "2pm", "4pm", "6pm"]);
    expect(labels()).toContain("Now");
    expect(labels()).toContain("100%");
    checkForecastGuides(hourly);
    const conditions = () =>
      [...hourly.querySelectorAll('[data-slot="weather-hourly-conditions"] svg')].map((icon) =>
        icon.parentElement?.getAttribute("title"),
      );
    expect(conditions()).toEqual(["Clear night", "Rain", "Partly cloudy", "Clear"]);
    checkForecastLegend(hourly);
    const readings = hourly.querySelectorAll("li");
    expect(readings).toHaveLength(17);
    expect(readings[1]?.textContent).not.toContain("% humidity");
    expect(readings[1]?.textContent).toContain("Overcast");
    expect(readings[4]?.textContent).toContain("current hour: 47°F, 75% humidity, Partly cloudy");
    expect(welcome.querySelector("[data-nav-id]")).toBeNull();
    clock.mockReturnValue(now + hour);
    await act(async () => {
      document.dispatchEvent(new window.Event("visibilitychange"));
    });
    expect(hours().at(0)).toBe("3am");
    expect(hours().at(-1)).toBe("7pm");
    expect(conditions()).toEqual(["Overcast"]);
    expect(hourly.querySelectorAll("li")[4]?.textContent).toContain(
      "current hour: 48°F, 74% humidity",
    );
    expect(requests).toBe(1);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
  } finally {
    clock.mockRestore();
    await page.dispose();
  }
});

test("Home shows current conditions below the date when hourly data is unavailable", async () => {
  const page = await mount({
    weatherExit: {
      _tag: "Success",
      value: {
        weather: {
          temperatureF: 48,
          conditionCode: 61,
          isDay: true,
          timeZone: "UTC",
          hourly: [],
          nextDays: [],
        },
      },
    },
  });
  try {
    await settle();
    const forecast = page.root.querySelector(
      '[data-slot="home-time-and-date"]',
    )?.nextElementSibling;
    expect(forecast?.querySelector('[data-slot="weather-current"]')?.textContent).toBe("48°F Rain");
    expect(forecast?.querySelector('[data-slot="weather-chart"]')).toBeNull();
  } finally {
    await page.dispose();
  }
});

test("Home updates the clock at noon without reloading", async () => {
  vi.useFakeTimers({ now: new Date(2026, 9, 30, 11, 59, 59) });
  try {
    const page = await mount();
    try {
      const clock = page.root.querySelector('[data-slot="home-clock"]');
      expect(clock?.textContent).toBe("11:59 AM");
      await advanceClock(999);
      expect(clock?.textContent).toBe("11:59 AM");
      await advanceClock(1);
      expect(clock?.textContent).toBe("12:00 PM");
    } finally {
      vi.useRealTimers();
      await page.dispose();
    }
  } finally {
    vi.useRealTimers();
  }
});

test.each([
  ["off", { _tag: "Success", value: { weather: null } }],
  [
    "unavailable",
    { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "WeatherUnavailable" } }] },
  ],
  [
    "malformed",
    { _tag: "Success", value: { weather: { temperatureF: "private upstream value" } } },
  ],
])(
  "Home keeps the clock and apps when weather is %s and recommendations fail",
  async (_mode, exit) => {
    let requests = 0;
    const page = await mount({
      weatherExit: exit,
      onWeather: () => {
        requests += 1;
      },
      recommendationsUnavailable: true,
    });
    try {
      await settle();
      expect(page.root.querySelector("#home-heading")?.closest("[hidden]")).toBeNull();
      expect(page.root.querySelector("time")?.getAttribute("datetime")).toBeTruthy();
      expect(page.root.querySelector("#apps-heading")?.textContent).toBe("Your Apps");
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
      expect(page.root.textContent).toContain("Unable to load recommendations");
      expect(page.root.textContent).not.toContain("private upstream value");
      expect(page.root.querySelector('[data-slot="weather-forecast"]')).toBeNull();
      expect(requests).toBe(1);
    } finally {
      await page.dispose();
    }
  },
);
