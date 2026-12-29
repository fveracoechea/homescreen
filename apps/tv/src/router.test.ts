import "./testing/dom";
import { expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory } from "@tanstack/react-router";
import { createTvRouter } from "./router";
import { mediaResponse } from "./testing/media-fixtures";

test("Home route search rejects unknown categories without losing valid selections", async () => {
  const history = createMemoryHistory({
    initialEntries: ["/?trending=week&trailers=invalid&popular=popular"],
  });
  const client = new QueryClient();
  const router = createTvRouter(client, history);
  try {
    await router.load();
    expect(router.state.matches.at(-1)?.search).toMatchObject({
      trending: "week",
      trailers: undefined,
      popular: undefined,
    });
  } finally {
    client.clear();
    history.destroy();
  }
});

test.each([
  ["/movies/$id", "693134", "film", { _tag: "Found", details: { film: { id: 693134 } } }],
  ["/tv/$id", "84773", "show", { show: { id: 84773 } }],
] as const)("%s preloads the same read used by the detail screen", async (to, id, kind, data) => {
  const history = createMemoryHistory();
  const client = new QueryClient();
  const router = createTvRouter(client, history);
  const received: Request[] = [];
  const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: new URL("http://localhost"),
  });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        received.push(request.clone());
        return mediaResponse(request);
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    await router.preloadRoute({ to, params: { id: "invalid" } });
    expect(received).toEqual([]);

    await router.preloadRoute({ to, params: { id } });
    const key = ["live-media", kind, id, "US"] as const;
    await client.getQueryCache().find({ queryKey: key, exact: true })?.promise;
    expect(client.getQueryData(key)).toMatchObject(data);
    expect(received).toHaveLength(1);
    const [request] = received;
    if (!request) throw new Error("Missing prefetch request");
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/media/rpc");
    expect(await request.json()).toMatchObject({
      tag: kind === "film" ? "Film" : "Show",
      payload: { id: kind === "film" ? id : Number(id), region: "US" },
    });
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
});
