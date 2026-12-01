import "./testing/dom";
import { expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory } from "@tanstack/react-router";
import { createTvRouter } from "./router";
import { mediaResponse } from "./testing/media-fixtures";

test.each([
  ["/movies/$id", "693134", "film", { method: "GET", path: "/media/movies/693134?region=US" }],
  [
    "/tv/$id",
    "84773",
    "show",
    {
      method: "POST",
      path: "/media/rpc",
      rpc: { tag: "Show", payload: { id: 84773, region: "US" } },
    },
  ],
] as const)(
  "%s preloads the same read used by the detail screen",
  async (to, id, kind, expected) => {
    const history = createMemoryHistory();
    const client = new QueryClient();
    const router = createTvRouter(client, history);
    const received: { method: string; path: string; rpc?: unknown }[] = [];
    const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
    Object.defineProperty(globalThis, "location", {
      configurable: true,
      value: new URL("http://localhost"),
    });
    const wire = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const request = new Request(input, init);
          const { pathname, search } = new URL(request.url);
          const { method } = request;
          received.push({
            method,
            path: pathname + search,
            ...(method === "POST" ? { rpc: await request.clone().json() } : {}),
          });
          return mediaResponse(request);
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    try {
      await router.preloadRoute({ to, params: { id: "invalid" } });
      expect(received).toEqual([]);

      await router.preloadRoute({ to, params: { id } });
      expect(received).toMatchObject([expected]);
      const key = ["live-media", kind, id, "US"] as const;
      await client.getQueryCache().find({ queryKey: key, exact: true })?.promise;
      expect(client.getQueryData(key)).toHaveProperty(`${kind}.id`, Number(id));
      await router.preloadRoute({ to, params: { id } });
      expect(received).toHaveLength(1);
      expect(history.location.pathname).toBe("/");
    } finally {
      if (originalLocation) Object.defineProperty(globalThis, "location", originalLocation);
      else Reflect.deleteProperty(globalThis, "location");
      wire.mockRestore();
      client.clear();
      history.destroy();
    }
  },
);
