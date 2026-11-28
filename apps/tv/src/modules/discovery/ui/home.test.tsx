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

test("Home shows today's forecast and seven individual days beside the welcome", async () => {
  const clock = spyOn(Date, "now").mockReturnValue(new Date(2026, 9, 30, 12, 53).getTime());
  const requests: string[] = [];
  const page = await mount((url) => {
    requests.push(url.pathname);
    return url.pathname === "/media/weather"
      ? Response.json({
          weather: {
            temperatureF: 51.4,
            conditionCode: 2,
            isDay: true,
            today: [
              { hour: 3, temperatureF: 42, conditionCode: 0, isDay: false },
              { hour: 9, temperatureF: 51, conditionCode: 2, isDay: true },
              { hour: 15, temperatureF: 60, conditionCode: 61, isDay: true },
              { hour: 21, temperatureF: 48, conditionCode: 3, isDay: false },
            ],
            nextDays: Array.from({ length: 7 }, (_, index) => ({
              date: new Date(Date.UTC(2026, 9, 31 + index)).toISOString().slice(0, 10),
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
    const welcome = page.root.querySelector('[aria-labelledby="home-greeting"]');
    if (!welcome) throw new Error("Home welcome is missing");
    expect(welcome.querySelector("h1")?.textContent).toBe("Good afternoon");
    expect(welcome.querySelector("time")?.textContent).toBe("12:53 PM");
    expect(welcome.textContent).toContain("Friday, October 30");
    expect(welcome.textContent).toContain("51°F");
    expect(welcome.textContent).toContain("Partly cloudy");
    const today = welcome.querySelector('[aria-labelledby="weather-today"]');
    if (!today) throw new Error("Today's forecast is missing");
    const labels = [...today.querySelectorAll("svg text")].map((node) => node.textContent);
    const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
    expect(labels.filter((label) => /^\d{2}$/.test(label ?? ""))).toEqual(hours);
    expect(today.textContent).toContain("42 to 60 degrees Fahrenheit");
    expect(today.querySelectorAll("li")).toHaveLength(4);
    expect(today.textContent).toContain("Clear night");
    const days = welcome.querySelectorAll('[aria-labelledby="weather-next-days"] li');
    expect(days).toHaveLength(7);
    const dates = [...days].map((day) => day.querySelector("time")?.getAttribute("datetime"));
    expect(dates.at(0)).toBe("2026-10-31");
    expect(dates.at(-1)).toBe("2026-11-06");
    expect(days[0]?.textContent).toContain("High 58°");
    expect(days[0]?.textContent).toContain("Low 42°");
    expect(welcome.textContent).not.toContain("Weather data by Open-Meteo");
    expect(welcome.querySelector("[data-nav-id]")).toBeNull();
    expect(requests).toContain("/media/weather");
    welcome.querySelector<HTMLAnchorElement>("a")?.focus();
    document.activeElement?.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
  } finally {
    clock.mockRestore();
    await page.dispose();
  }
});

test("Home updates the greeting at noon and 6 PM without reloading", async () => {
  vi.useFakeTimers({ now: new Date(2026, 9, 30, 11, 59, 59) });
  try {
    const page = await mount((url) =>
      url.pathname === "/media/weather"
        ? Response.json({ weather: null })
        : Response.json({ source: "live", items: [] }),
    );
    try {
      const greeting = page.root.querySelector("#home-greeting");
      expect(greeting?.textContent).toBe("Good morning");
      await advanceClock(999);
      expect(greeting?.textContent).toBe("Good morning");
      await advanceClock(1);
      expect(greeting?.textContent).toBe("Good afternoon");
      await advanceClock(6 * 60 * 60 * 1000);
      expect(greeting?.textContent).toBe("Good evening");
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
    expect(page.root.querySelector("#home-greeting")?.closest("[hidden]")).toBeNull();
    expect(page.root.querySelector("time")?.getAttribute("datetime")).toBeTruthy();
    expect(page.root.querySelector("#apps-heading")?.textContent).toBe("Your Apps");
    expect(page.root.textContent).toContain("Unable to load recommendations");
    expect(page.root.querySelector("#weather-today")).toBeNull();
    expect(page.root.querySelector("#weather-next-days")).toBeNull();
  } finally {
    await page.dispose();
  }
});
