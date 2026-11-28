import { expect, spyOn, test, vi } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { FileLocationProvider } from "../../../lib/file-location";
import { App } from "../../../App";

async function settle() {
  await act(async () => {
    await Bun.sleep(20);
  });
}

function advanceClock(milliseconds: number) {
  return act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

async function mount(respond: (url: URL) => Response) {
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(async (input: RequestInfo | URL) => respond(new URL(new Request(input).url)), {
      preconnect: globalThis.fetch.preconnect,
    }),
  );
  const client = new QueryClient();
  const root = document.createElement("div");
  document.body.append(root);
  await act(() =>
    render(
      <QueryClientProvider client={client}>
        <FileLocationProvider>
          <App />
        </FileLocationProvider>
      </QueryClientProvider>,
      root,
    ),
  );
  return {
    root,
    async dispose() {
      await act(() => render(null, root));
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
  const conditions = welcome.querySelector('[data-slot="weather-current"]');
  expect(conditions?.textContent).toContain("51°F");
  expect(conditions?.textContent).toContain("Partly cloudy");
  const timeAndDate = conditions?.nextElementSibling;
  expect(timeAndDate?.getAttribute("data-slot")).toBe("home-time-and-date");
  expect(timeAndDate?.nextElementSibling?.getAttribute("data-slot")).toBe("weather-forecast");
  expect(welcome.querySelector("h2")).toBeNull();
  expect(conditions?.querySelector("a")).toBeNull();
}

function checkDailyForecast(welcome: Element) {
  const days = welcome.querySelectorAll('[data-slot="weather-day"]');
  expect(days).toHaveLength(7);
  const dates = [...days].map((day) => day.querySelector("time")?.getAttribute("datetime"));
  expect(dates.at(0)).toBe("2026-11-29");
  expect(dates.at(-1)).toBe("2026-12-05");
  expect(days[0]?.textContent).toContain("High 58°");
  expect(days[0]?.textContent).toContain("Low 42°");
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
  expect(horizontal.length).toBeGreaterThan(0);
  expect(gridLines.every((line) => line.getAttribute("stroke-dasharray") === "1 4")).toBe(true);
  expect(gridLines.every((line) => line.getAttribute("stroke-linecap") === "round")).toBe(true);
}

test("Home shows the rolling forecast below the clock and date", async () => {
  const now = new Date(2026, 10, 28, 6, 53).getTime();
  const clock = spyOn(Date, "now").mockReturnValue(now);
  const firstHour = new Date(2026, 10, 28, 1).getTime();
  const hour = 60 * 60 * 1000;
  const requests: string[] = [];
  const page = await mount((url) => {
    requests.push(url.pathname);
    return url.pathname === "/media/weather"
      ? Response.json({
          weather: {
            temperatureF: 51.4,
            conditionCode: 2,
            isDay: true,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            hourly: Array.from({ length: 19 }, (_, index) => ({
              timestamp: firstHour + index * hour,
              temperatureF: 42 + index,
              humidityPercent: index === 2 ? null : 80 - index,
            })),
            nextDays: Array.from({ length: 7 }, (_, index) => ({
              date: new Date(Date.UTC(2026, 10, 29 + index)).toISOString().slice(0, 10),
              highF: 58 + index,
              lowF: 42 - index,
              conditionCode: 61,
            })),
          },
        })
      : Response.json({ source: "live", items: [] });
  });
  try {
    await settle();
    const welcome = page.root.querySelector('[data-slot="home-welcome"]');
    if (!welcome) throw new Error("Home welcome is missing");
    checkWelcomeLayout(welcome);
    checkDailyForecast(welcome);
    const hourly = welcome.querySelector('[data-slot="weather-hourly"]');
    if (!hourly) throw new Error("Hourly forecast is missing");
    const labels = () => [...hourly.querySelectorAll("svg text")].map((node) => node.textContent);
    const hours = () => labels().filter((label) => /^\d{1,2}[ap]m$/.test(label ?? ""));
    expect(hours()).toEqual(["2am", "4am", "6am", "8am", "10am", "12pm", "2pm", "4pm", "6pm"]);
    expect(labels()).toContain("Now");
    expect(labels()).toContain("100%");
    checkForecastGuides(hourly);
    const readings = hourly.querySelectorAll("li");
    expect(readings).toHaveLength(17);
    expect(readings[1]?.textContent).not.toContain("% humidity");
    expect(readings[4]?.textContent).toContain("current hour: 47°F, 75% humidity");
    expect(hourly.nextElementSibling?.getAttribute("data-slot")).toBe("weather-next-days");
    expect(welcome.querySelector("[data-nav-id]")).toBeNull();
    clock.mockReturnValue(now + hour);
    await act(() => {
      document.dispatchEvent(new window.Event("visibilitychange"));
    });
    expect(hours().at(0)).toBe("3am");
    expect(hours().at(-1)).toBe("7pm");
    expect(hourly.querySelectorAll("li")[4]?.textContent).toContain(
      "current hour: 48°F, 74% humidity",
    );
    expect(requests.filter((path) => path === "/media/weather")).toHaveLength(1);
    document.activeElement?.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
  } finally {
    clock.mockRestore();
    await page.dispose();
  }
});

test("Home updates the clock at noon without reloading", async () => {
  vi.useFakeTimers({ now: new Date(2026, 9, 30, 11, 59, 59) });
  try {
    const page = await mount((url) =>
      url.pathname === "/media/weather"
        ? Response.json({ weather: null })
        : Response.json({ source: "live", items: [] }),
    );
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

test("Home keeps the clock and apps when weather is off and recommendations fail", async () => {
  const page = await mount((url) =>
    url.pathname === "/media/weather"
      ? Response.json({ weather: null })
      : new Response(null, { status: 503 }),
  );
  try {
    await settle();
    expect(page.root.querySelector("#home-heading")?.closest("[hidden]")).toBeNull();
    expect(page.root.querySelector("time")?.getAttribute("datetime")).toBeTruthy();
    expect(page.root.querySelector("#apps-heading")?.textContent).toBe("Your Apps");
    expect(page.root.textContent).toContain("Unable to load recommendations");
    expect(page.root.querySelector('[data-slot="weather-forecast"]')).toBeNull();
  } finally {
    await page.dispose();
  }
});
