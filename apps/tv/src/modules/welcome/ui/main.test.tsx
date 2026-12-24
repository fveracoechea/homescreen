import "../../../testing/dom";
import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { Greeting } from "./main";

test("Welcome renders a local clock and date without a forecast", async () => {
  const client = new QueryClient();
  client.setQueryData(["weather"], null);
  const element = document.createElement("div");
  const root = createRoot(element);
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Greeting />
        </QueryClientProvider>,
      ),
    );
    expect(element.querySelector("[data-slot=home-clock]")?.getAttribute("datetime")).toBeTruthy();
    expect(element.querySelector("[data-slot=home-date]")?.textContent).toBeTruthy();
    expect(element.querySelector("[data-slot=weather-forecast]")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    client.clear();
  }
});
