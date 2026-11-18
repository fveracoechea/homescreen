import { afterEach, expect, expectTypeOf, test } from "bun:test";
import type { z } from "zod";
import type { statusOutput } from "@homescreen/contracts/home-status/schemas";
import { HomeStatusClient } from "./client";

const servers: Bun.Server<undefined>[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

function fixture(handler: (request: Request) => Response | Promise<Response>) {
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: handler });
  servers.push(server);
  return server.url.origin;
}

test("the typed status read validates its request and returns parsed status", async () => {
  const origin = fixture((request) => {
    expect(new URL(request.url).pathname).toBe("/status/primary");
    expect(request.method).toBe("GET");
    expect(request.headers.get("authorization")).toBe("Bearer synthetic-token");
    return Response.json({ availability: "available", state: "on" });
  });
  expect(typeof HomeStatusClient.create).toBe("function");
  expect(() => HomeStatusClient.create({ origin, token: "synthetic-token" })).not.toThrow();
  const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
  expect(typeof read).toBe("function");
  expect(
    await read({
      route: "@get/status/:key",
      options: { params: { key: "primary" }, query: {} },
    }).catch((error: unknown) => error),
  ).toEqual({
    availability: "available",
    state: "on",
  });
});

test("invalid reads never reach the wire", async () => {
  let calls = 0;
  const origin = fixture(() => {
    calls++;
    return Response.json({ availability: "unavailable" });
  });
  const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
  expect(
    // @ts-expect-error Unknown routes are not a read capability.
    await read({ route: "/private", options: { params: { key: "primary" }, query: {} } }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("HTTP request failed"));
  expect(
    await read({
      route: "@get/status/:key",
      options: {
        // @ts-expect-error An upstream entity is not a configured public key.
        params: { key: "light.private" },
        query: {},
      },
    }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(
    await read({
      route: "@get/status/:key",
      options: {
        params: { key: "primary" },
        // @ts-expect-error There is no arbitrary query forwarding.
        query: { url: "http://private" },
      },
    }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(calls).toBe(0);
});

test("invalid output rejects without returning payload or validation details", async () => {
  const origin = fixture(() =>
    Response.json({ availability: "available", secret: "synthetic-secret" }),
  );
  const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
  expect(
    await read({
      route: "@get/status/:key",
      options: { params: { key: "primary" }, query: {} },
    }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
});

test.each([401, 429, 503])(
  "the status client rejects status %s once without exposing secrets",
  async (status) => {
    let calls = 0;
    const origin = fixture(() => {
      calls++;
      return new Response("synthetic-secret", { status, statusText: "synthetic-secret" });
    });
    const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
    expect(
      await read({
        route: "@get/status/:key",
        options: { params: { key: "primary" }, query: {} },
      }).catch((error: unknown) => error),
    ).toEqual(new Error("HTTP request failed"));
    expect(calls).toBe(1);
  },
);

test("client callers cannot override validation, transport, authentication or retry policy", async () => {
  let calls = 0;
  const origin = fixture(() => {
    calls++;
    return Response.json({ availability: "unavailable" });
  });
  const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
  expect(
    await read({
      route: "@get/status/:key",
      options: {
        params: { key: "primary" },
        query: {},
        // @ts-expect-error Callers cannot enable retries or change transport policy.
        retry: 2,
      },
    }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(calls).toBe(0);
});

test("the client preserves exact schema inference and honest unavailable status", async () => {
  const origin = fixture(() => Response.json({ availability: "unavailable" }));
  const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
  expectTypeOf<Awaited<ReturnType<typeof read>>>().toEqualTypeOf<z.output<typeof statusOutput>>();
  expectTypeOf<Parameters<typeof read>[0]["route"]>().toEqualTypeOf<"@get/status/:key">();
  expectTypeOf<Parameters<typeof read>[0]["options"]["params"]>().toEqualTypeOf<{
    key: "primary";
  }>();
  expectTypeOf<Parameters<typeof read>[0]["options"]["query"]>().toEqualTypeOf<
    Record<string, never>
  >();
  expect(
    await read({ route: "@get/status/:key", options: { params: { key: "primary" }, query: {} } }),
  ).toEqual({
    availability: "unavailable",
  });
});

test("hidden option fields cannot replace the configured credential", async () => {
  const credentials: (string | null)[] = [];
  const origin = fixture((request) => {
    credentials.push(request.headers.get("authorization"));
    return Response.json({ availability: "unavailable" });
  });
  const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
  const options = { params: { key: "primary" as const }, query: {} };
  Object.defineProperty(options, "headers", {
    value: { authorization: "Bearer replacement-token" },
  });
  expect(await read({ route: "@get/status/:key", options })).toEqual({
    availability: "unavailable",
  });
  expect(credentials).toEqual(["Bearer synthetic-token"]);
});

test("the actual status client uses the bounded transport with external signals", async () => {
  const origin = fixture(async () => {
    await Bun.sleep(250);
    return Response.json({ availability: "unavailable" });
  });
  const read = HomeStatusClient.create({ origin, token: "synthetic-token", totalMs: 30 });
  expect(
    await read({
      route: "@get/status/:key",
      options: {
        params: { key: "primary" },
        query: {},
        signal: new AbortController().signal,
      },
    }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
});

test("client configuration fails closed for empty and header-injecting credentials", () => {
  expect(() => HomeStatusClient.create({ origin: "http://127.0.0.1", token: "" })).toThrow(
    "Invalid HTTP configuration",
  );
  expect(() =>
    HomeStatusClient.create({ origin: "http://127.0.0.1", token: "token\r\nprivate" }),
  ).toThrow("Invalid HTTP configuration");
});

test("the status client forwards cancellation without exposing the abort reason", async () => {
  const cancellation = new AbortController();
  const origin = fixture(() => {
    cancellation.abort("synthetic-private-reason");
    return Response.json({ availability: "unavailable" });
  });
  const read = HomeStatusClient.create({ origin, token: "synthetic-token" });
  expect(
    await read({
      route: "@get/status/:key",
      options: {
        params: { key: "primary" },
        query: {},
        signal: cancellation.signal,
      },
    }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
});
