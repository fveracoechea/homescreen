import "../../testing/dom";
import { expect, spyOn, test, vi } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { createFileHistory } from "../../lib/file-history";
import { createTvRouter } from "../../router";
import { discoveryRpcResponse, weatherRpcResponse } from "../../testing/media-fixtures";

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
  const conditions = timeAndDate?.nextElementSibling;
  expect(conditions?.getAttribute("data-slot")).toBe("weather-current");
  expect(welcome.querySelectorAll('[data-slot="weather-current"]')).toHaveLength(1);
  expect(conditions?.textContent).toContain("51°F");
  expect(conditions?.textContent).toContain("Partly cloudy");
  expect(conditions?.nextElementSibling?.getAttribute("data-slot")).toBe("weather-hourly");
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
            temperatureF: 42.6 + index,
            humidityPercent: index === 2 ? null : 80 - index,
            conditionCode: index === 6 || index === 7 ? 0 : 999,
            isDay: index >= 7,
          })).reverse(),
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
    const hours = () =>
      [...hourly.querySelectorAll("time")].map(
        (time) => time.textContent?.match(/^\d+ [AP]M/)?.[0],
      );
    expect(hours()).toEqual([
      "7 AM",
      "8 AM",
      "9 AM",
      "10 AM",
      "11 AM",
      "12 PM",
      "1 PM",
      "2 PM",
      "3 PM",
      "4 PM",
      "5 PM",
      "6 PM",
    ]);
    const readings = hourly.querySelectorAll("li");
    expect(readings[0]?.querySelector("svg + span")?.textContent).toBe("Clear night");
    expect(readings[1]?.querySelector("svg + span")?.textContent).toBe("Clear");
    expect(readings[2]?.querySelector("svg + span")?.textContent).toBe("Unknown conditions");
    expect(readings[0]?.textContent).toContain("49°F");
    expect(welcome.querySelector("[data-nav-id]")).toBeNull();
    clock.mockReturnValue(new Date(2026, 10, 28, 7).getTime());
    await act(async () => {
      document.dispatchEvent(new window.Event("visibilitychange"));
    });
    expect(hours().at(0)).toBe("8 AM");
    expect(hours().at(-1)).toBe("7 PM");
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
    const current = page.root.querySelector('[data-slot="weather-current"]');
    expect(current?.textContent).toContain("48°F");
    expect(current?.textContent).toContain("Rain");
    expect(page.root.querySelector('[data-slot="weather-hourly"]')).toBeNull();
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
      const apps = page.root.querySelector('section[aria-label="Your Apps"]');
      expect(apps).not.toBeNull();
      expect(apps?.textContent).not.toContain("Your Apps");
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
      expect(page.root.textContent).toContain("Unable to load trending titles");
      expect(page.root.textContent).not.toContain("private upstream value");
      expect(page.root.querySelector('[data-slot="weather-current"]')).toBeNull();
      expect(page.root.querySelector('[data-slot="weather-hourly"]')).toBeNull();
      expect(requests).toBe(1);
    } finally {
      await page.dispose();
    }
  },
);
