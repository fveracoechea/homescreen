import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/preact-query";
import { HomeControl } from "./main";

const client = new QueryClient();
const configuration = {
  mode: "synthetic",
  origin: "https://127.0.0.1:4443",
  credential: "desktop." + "x".repeat(32),
  totalMs: 60,
  bodyMs: 20,
};
const wire = spyOn(globalThis, "fetch");
afterEach(() => {
  client.clear();
  wire.mockReset();
});
afterAll(() => wire.mockRestore());

test.each([401, 403, 404, 500, 302])(
  "HTTP %i rejects with sanitized status and no retry",
  async (status) => {
    let calls = 0;
    wire.mockImplementation(
      Object.assign(
        async () => {
          calls += 1;
          return new Response("sensitive wire content", { status });
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const scope = HomeControl.createScope(client, configuration);
    expect(await scope.read().catch((error: unknown) => error)).toEqual(
      new Error(
        status === 401 || status === 403 ? "Status access rejected" : "Status request failed",
      ),
    );
    expect(calls).toBe(1);
    scope.dispose();
  },
);

test.each([200, 500])(
  "streamed decompressed bytes are bounded and cancelled for HTTP %i",
  async (status) => {
    let cancelled = false;
    wire.mockImplementation(
      Object.assign(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new Uint8Array(status === 200 ? 16385 : 4097));
              },
              cancel() {
                cancelled = true;
              },
            }),
            { status },
          ),
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const scope = HomeControl.createScope(client, configuration);
    expect(await scope.read().catch((error: unknown) => error)).toEqual(
      new Error("Status request failed"),
    );
    expect(cancelled).toBe(true);
    scope.dispose();
  },
);

test("stalled body deadlines cancel the reader without retaining wire errors", async () => {
  let cancelled = 0;
  wire.mockImplementation(
    Object.assign(
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            cancel() {
              cancelled += 1;
            },
          }),
        ),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, configuration);
  expect(await Promise.all([scope.read(), scope.read()]).catch((error: unknown) => error)).toEqual(
    new Error("Status request failed"),
  );
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(cancelled).toBe(2);
  scope.dispose();
});

test("total deadline and external abort reach stalled header requests independently", async () => {
  let cancelled = 0;
  wire.mockImplementation(
    Object.assign(
      (input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const request = new Request(input, init);
          request.signal.addEventListener(
            "abort",
            () => {
              cancelled += 1;
              reject(new Error("secret credential"));
            },
            { once: true },
          );
        }),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, configuration);
  const controller = new AbortController();
  const external = scope.read(controller.signal);
  const deadline = scope.read();
  setTimeout(() => controller.abort(), 5);
  const outcomes = await Promise.allSettled([external, deadline]);
  expect(outcomes.map((outcome) => outcome.status)).toEqual(["rejected", "rejected"]);
  expect(cancelled).toBe(2);
  scope.dispose();
});

test("a preaborted signal sends no wire request", async () => {
  let calls = 0;
  wire.mockImplementation(
    Object.assign(
      async () => {
        calls += 1;
        return Response.json({});
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, configuration);
  const controller = new AbortController();
  controller.abort();
  expect(await scope.read(controller.signal).catch((error: unknown) => error)).toEqual(
    new Error("Status request failed"),
  );
  expect(calls).toBe(0);
  scope.dispose();
});
