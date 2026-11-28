import { expect, spyOn, test } from "bun:test";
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

test("Home starts with the local greeting, clock, date, and Fahrenheit weather", async () => {
  const clock = spyOn(Date, "now").mockReturnValue(new Date(2026, 9, 30, 12, 53).getTime());
  const requests: string[] = [];
  const page = await mount((url) => {
    requests.push(url.pathname);
    return url.pathname === "/media/weather"
      ? Response.json({ weather: { temperatureF: 51.4, conditionCode: 2, isDay: true } })
      : Response.json({ source: "live", items: [] });
  });
  try {
    await settle();
    const welcome = page.root.querySelector('[aria-labelledby="home-greeting"]');
    expect(welcome?.querySelector("h1")?.textContent).toBe("Good afternoon");
    expect(welcome?.querySelector("time")?.textContent).toBe("12:53 PM");
    expect(welcome?.textContent).toContain("Friday, October 30");
    expect(welcome?.textContent).toContain("51°F");
    expect(welcome?.textContent).toContain("Partly cloudy");
    expect(welcome?.querySelector("[data-nav-id]") === null).toBe(true);
    expect(requests).toContain("/media/weather");
    welcome?.querySelector<HTMLAnchorElement>("a")?.focus();
    document.activeElement?.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
  } finally {
    clock.mockRestore();
    await page.dispose();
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
    expect(page.root.textContent).not.toContain("Weather data by Open-Meteo");
  } finally {
    await page.dispose();
  }
});
