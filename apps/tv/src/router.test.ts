import "./testing/dom";
import { expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory } from "@tanstack/react-router";
import { createTvRouter } from "./router";
import { mediaResponse } from "./testing/media-fixtures";

test.each([
  ["/movies/$id", "693134", "film", "/media/movies/693134"],
  ["/tv/$id", "84773", "show", "/media/tv/84773"],
] as const)("%s preloads the same read used by the detail screen", async (to, id, kind, path) => {
  const history = createMemoryHistory();
  const client = new QueryClient();
  const router = createTvRouter(client, history);
  const received: string[] = [];
  const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: new URL("http://localhost"),
  });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL) => {
        const url = new URL(new Request(input).url);
        received.push(url.pathname + url.search);
        return mediaResponse(input);
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    await router.preloadRoute({ to, params: { id: "invalid" } });
    expect(received).toEqual([]);

    await router.preloadRoute({ to, params: { id } });
    expect(received).toEqual([`${path}?region=US`]);
    const key = ["live-media", kind, id, "US"] as const;
    await client.getQueryCache().find({ queryKey: key, exact: true })?.promise;
    expect(client.getQueryData(key)).toHaveProperty(`${kind}.id`, Number(id));
    await router.preloadRoute({ to, params: { id } });
    expect(received).toEqual([`${path}?region=US`]);
    expect(history.location.pathname).toBe("/");
  } finally {
    if (originalLocation) Object.defineProperty(globalThis, "location", originalLocation);
    else Reflect.deleteProperty(globalThis, "location");
    wire.mockRestore();
    client.clear();
    history.destroy();
  }
});
