import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/preact-query";
import { HomeControl } from "./main";
import { createTransport } from "./transport";
import { configuration as configurationSchema } from "./validation";

const client = new QueryClient();
const configuration = {
  mode: "synthetic",
  origin: "https://127.0.0.1:4443",
  credential: "desktop." + "x".repeat(32),
  totalMs: 60,
  bodyMs: 20,
};
const wire = spyOn(globalThis, "fetch");
async function bounded(promise: Promise<unknown>) {
  return Promise.race([
    promise.catch((error: unknown) => error),
    new Promise((resolve) => setTimeout(() => resolve(new Error("Test deadline exceeded")), 250)),
  ]);
}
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
    expect(await bounded(scope.read())).toEqual(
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
                const content = JSON.stringify({ availability: "unavailable" }).padEnd(
                  status === 200 ? 16385 : 4097,
                );
                controller.enqueue(new TextEncoder().encode(content));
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
    const scope = HomeControl.createScope(client, {
      ...configuration,
      totalMs: 1000,
      bodyMs: 1000,
    });
    expect(await bounded(scope.read())).toEqual(new Error("Status request failed"));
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
  const scope = HomeControl.createScope(client, { ...configuration, totalMs: 1000 });
  expect(await bounded(Promise.all([scope.read(), scope.read()]))).toEqual(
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
  const outcomes = await Promise.all([bounded(external), bounded(deadline)]);
  expect(outcomes).toEqual([
    new Error("Status request failed"),
    new Error("Status request failed"),
  ]);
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

test("external cancellation takes effect before the total deadline", async () => {
  wire.mockImplementation(
    Object.assign(
      (input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const request = new Request(input, init);
          request.signal.addEventListener("abort", () => reject(new Error("wire credential")));
        }),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, { ...configuration, totalMs: 1000 });
  const controller = new AbortController();
  const pending = bounded(scope.read(controller.signal));
  setTimeout(() => controller.abort(), 5);
  expect(await pending).toEqual(new Error("Status request failed"));
  scope.dispose();
});

test("the transport preserves valid bytes and fixed browser credential/cache/redirect policy", async () => {
  let request: Request | undefined;
  let policy: RequestInit | undefined;
  wire.mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        policy = init;
        request = new Request(input, init);
        return Response.json({ availability: "available", state: "synthetic idle" });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, configuration);
  expect(await bounded(scope.read())).toEqual({
    availability: "available",
    state: "synthetic idle",
  });
  expect(request?.redirect).toBe("error");
  expect(policy?.credentials).toBe("omit");
  expect(policy?.cache).toBe("no-store");
  expect(policy?.referrerPolicy).toBe("no-referrer");
  scope.dispose();
});

test("the transport accepts exact success byte limits and handles a missing body", async () => {
  const transport = createTransport(configurationSchema.parse(configuration));
  const content = JSON.stringify({ availability: "unavailable" }).padEnd(16384);
  wire.mockImplementationOnce(
    Object.assign(async () => new Response(content), { preconnect: globalThis.fetch.preconnect }),
  );
  const response = await Promise.resolve()
    .then(() => transport(`${configuration.origin}/status/primary`))
    .catch((error: unknown) => error);
  expect(response instanceof Response).toBe(true);
  if (!(response instanceof Response)) return;
  expect(response.headers.get("content-type")).toBe("application/json");
  expect(await response.text()).toBe(content);
  wire.mockImplementationOnce(
    Object.assign(async () => new Response(null), { preconnect: globalThis.fetch.preconnect }),
  );
  const empty = await transport(`${configuration.origin}/status/primary`).catch(
    (error: unknown) => error,
  );
  expect(empty instanceof Response).toBe(true);
  if (empty instanceof Response) expect(await empty.text()).toBe("");
});

test.each([new Error("wire credential"), "wire credential"])(
  "the transport itself sanitizes wire failures %#",
  async (failure) => {
    wire.mockImplementation(
      Object.assign(
        async () => {
          throw failure;
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const transport = createTransport(configurationSchema.parse(configuration));
    expect(await bounded(transport(`${configuration.origin}/status/primary`))).toEqual(
      new Error("Status request failed"),
    );
  },
);

test("settled reads clear both deadlines and detach their external cancellation listener", async () => {
  let fetched: AbortSignal | undefined;
  wire.mockImplementation(
    Object.assign(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        fetched = init?.signal ?? undefined;
        return Response.json({ availability: "unavailable" });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const transport = createTransport(configurationSchema.parse(configuration));
  const controller = new AbortController();
  expect(
    (await bounded(
      transport(`${configuration.origin}/status/primary`, { signal: controller.signal }),
    )) instanceof Response,
  ).toBe(true);
  controller.abort();
  await new Promise((resolve) => setTimeout(resolve, 80));
  expect(fetched?.aborted).toBe(false);
});

test("foreign origins and non-GET transport requests fail before the wire", async () => {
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
  const transport = createTransport(configurationSchema.parse(configuration));
  expect(await bounded(transport("https://127.0.0.1:4444/status/primary"))).toEqual(
    new Error("Status request failed"),
  );
  expect(
    await bounded(transport(`${configuration.origin}/status/primary`, { method: "POST" })),
  ).toEqual(new Error("Status request failed"));
  expect(calls).toBe(0);
});

test("the transport returns only its fixed HTTP failure text", async () => {
  wire.mockImplementation(
    Object.assign(async () => new Response("sensitive wire content", { status: 503 }), {
      preconnect: globalThis.fetch.preconnect,
    }),
  );
  const transport = createTransport(configurationSchema.parse(configuration));
  expect(await bounded(transport(`${configuration.origin}/status/primary`))).toEqual(
    new Error("Status request failed"),
  );
});
