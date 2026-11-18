import { expect, expectTypeOf, spyOn, test } from "bun:test";
import type { z } from "zod";
import type { statusOutput } from "../../../app-server/src/modules/home-status/schemas";
import { HomeControl } from "./main";
import { QueryClient } from "@tanstack/preact-query";
import { StatusClient } from "./client";

const configuration = {
  mode: "synthetic",
  origin: "https://127.0.0.1:4443",
  credential: "desktop." + "x".repeat(32),
};
const client = new QueryClient();

test("explicit synthetic configuration reads and validates the shared status contract", async () => {
  const calls: Request[] = [];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push(new Request(input, init));
        return Response.json({ availability: "available", state: "synthetic idle" });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    expect(() => HomeControl.createScope(client, configuration)).not.toThrow();
    const scope = HomeControl.createScope(client, configuration);
    expect(
      await Promise.resolve()
        .then(() => scope.read())
        .catch((error: unknown) => error),
    ).toEqual({ availability: "available", state: "synthetic idle" });
    expect(calls[0]?.url).toBe("https://127.0.0.1:4443/status/primary");
    expect(calls[0]?.headers.get("authorization")).toBe(`Bearer ${configuration.credential}`);
    scope.dispose();
    expect(() => StatusClient.configure({ ...configuration, mode: "production" })).toThrow(
      "Invalid synthetic configuration",
    );
  } catch (error) {
    expect(error).toBeUndefined();
  } finally {
    wire.mockRestore();
    client.clear();
  }
});

test.each([
  { availability: "available", state: "" },
  { availability: "available", state: "x".repeat(257) },
  { availability: "available", state: "idle", credential: "leaked" },
  { availability: "unknown" },
  null,
  "invalid",
  { availability: "unavailable", state: "idle" },
])("malformed wire output is rejected without exposing the response %#", async (output) => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(async () => Response.json(output), { preconnect: globalThis.fetch.preconnect }),
  );
  try {
    const scope = HomeControl.createScope(client, configuration);
    expect(await scope.read().catch((error: unknown) => error)).toEqual(
      new Error("Status request failed"),
    );
    scope.dispose();
  } finally {
    wire.mockRestore();
    client.clear();
  }
});

test("unavailable is parsed as a status, not a request failure", async () => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(async () => Response.json({ availability: "unavailable" }), {
      preconnect: globalThis.fetch.preconnect,
    }),
  );
  try {
    const scope = HomeControl.createScope(client, configuration);
    expect(await scope.read()).toEqual({ availability: "unavailable" });
    scope.dispose();
  } finally {
    wire.mockRestore();
    client.clear();
  }
});

test("the inferred HTTP boundary rejects route and hidden option overrides at runtime", async () => {
  let calls = 0;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () => {
        calls += 1;
        return Response.json({ availability: "unavailable" });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    const read = StatusClient.configure(configuration);
    expectTypeOf<Awaited<ReturnType<typeof read>>>().toEqualTypeOf<z.output<typeof statusOutput>>();
    const options = { params: { key: "primary" as const }, query: {} };
    // @ts-expect-error Unknown routes must remain outside the inferred contract.
    expect(await read("@get/arbitrary", options).catch((error: unknown) => error)).toEqual(
      new Error("Status request failed"),
    );
    for (const override of [
      "headers",
      "schema",
      "output",
      "customFetchImpl",
      "baseURL",
      "retry",
      "method",
      "disableValidation",
      "plugins",
    ]) {
      expect(
        await read({
          route: "@get/status/:key",
          options: { ...options, [override]: "hidden override" },
        }).catch((error: unknown) => error),
      ).toEqual(new Error("Status request failed"));
    }
    expect(
      await read({
        route: "@get/status/:key",
        // @ts-expect-error A different status key must fail inferred request typing.
        options: { params: { key: "other" }, query: {} },
      }).catch((error: unknown) => error),
    ).toEqual(new Error("Status request failed"));
    expect(
      await read({
        route: "@get/status/:key",
        // @ts-expect-error Arbitrary query forwarding is outside the inferred contract.
        options: { ...options, query: { secret: "no" } },
      }).catch((error: unknown) => error),
    ).toEqual(new Error("Status request failed"));
    expect(calls).toBe(0);
  } finally {
    wire.mockRestore();
  }
});

test("the HTTP client forwards cancellation and preserves only the fixed rejected-access message", async () => {
  let calls = 0;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () => {
        calls += 1;
        return new Response("sensitive", { status: 401 });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    const scope = HomeControl.createScope(client, configuration);
    expect(await scope.read().catch((error: unknown) => error)).toEqual(
      new Error("Status access rejected"),
    );
    const controller = new AbortController();
    controller.abort();
    expect(await scope.read(controller.signal).catch((error: unknown) => error)).toEqual(
      new Error("Status request failed"),
    );
    expect(calls).toBe(1);
    scope.dispose();
  } finally {
    wire.mockRestore();
    client.clear();
  }
});

test("non-enumerable, symbol and inherited transport overrides are rejected, not silently accepted", async () => {
  let calls = 0;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () => {
        calls += 1;
        return Response.json({ availability: "unavailable" });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    const read = StatusClient.configure(configuration);
    for (const name of ["headers", "output", "customFetchImpl", Symbol("transport")]) {
      const options = { params: { key: "primary" as const }, query: {} };
      Object.defineProperty(options, name, { value: "hidden" });
      expect(
        await read({ route: "@get/status/:key", options }).catch((error: unknown) => error),
      ).toEqual(new Error("Status request failed"));
    }
    const options = { params: { key: "primary" as const }, query: {} };
    Object.setPrototypeOf(options, { headers: "inherited" });
    expect(
      await read({ route: "@get/status/:key", options }).catch((error: unknown) => error),
    ).toEqual(new Error("Status request failed"));
    expect(calls).toBe(0);
  } finally {
    wire.mockRestore();
  }
});
