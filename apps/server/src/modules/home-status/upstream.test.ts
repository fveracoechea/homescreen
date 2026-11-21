import { afterEach, expect, expectTypeOf, test } from "bun:test";
import { readUpstream } from "./upstream";
import { certificate } from "../access/security.fixture";

const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

function fixture(handler: (request: Request) => Response | Promise<Response>) {
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: handler });
  servers.push(server);
  return { origin: server.url.origin, token: "u".repeat(32), totalMs: 100, bodyMs: 30 };
}

test("upstream request and parsed result retain inferred schema types", async () => {
  const requests: { method: string; path: string; authorization: string | null }[] = [];
  const settings = fixture((request) => {
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname,
      authorization: request.headers.get("authorization"),
    });
    return Response.json({ entity_id: "sensor.synthetic_primary", state: "off" });
  });
  expectTypeOf<Awaited<ReturnType<typeof readUpstream>>>().toEqualTypeOf<{
    entity_id: string;
    state: string;
  }>();
  expect(
    await readUpstream({ settings, entity: "sensor.synthetic_primary" }).catch(
      (error: unknown) => error,
    ),
  ).toEqual({
    entity_id: "sensor.synthetic_primary",
    state: "off",
  });
  expect(requests).toEqual([
    {
      method: "GET",
      path: "/api/states/sensor.synthetic_primary",
      authorization: `Bearer ${"u".repeat(32)}`,
    },
  ]);
});

test("configured upstream TLS trust works without insecure verification fallback", async () => {
  const tls = await certificate();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    tls,
    fetch() {
      return Response.json({ entity_id: "sensor.synthetic_primary", state: "on" });
    },
  });
  servers.push(server);
  const settings = { origin: server.url.origin, token: "u".repeat(32), totalMs: 100, bodyMs: 30 };
  expect(
    await readUpstream({ settings, entity: "sensor.synthetic_primary" }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("Status upstream unavailable"));
  expect(
    await readUpstream({
      settings: { ...settings, ca: tls.cert },
      entity: "sensor.synthetic_primary",
    }).catch(() => ({ rejected: true })),
  ).toEqual({ entity_id: "sensor.synthetic_primary", state: "on" });
});

test.each([
  { entity_id: "sensor.synthetic_other", state: "on" },
  { entity_id: "sensor.synthetic_primary", state: 1 },
  { entity_id: "sensor.synthetic_primary", state: "" },
  { entity_id: "sensor.synthetic_primary", state: "x".repeat(257) },
  { entity_id: "sensor.synthetic_primary", state: `reflected-${"u".repeat(32)}` },
  { entity_id: "sensor.synthetic_primary", state: "on", canary: "synthetic-secret-canary" },
])("invalid upstream payload rejects without validation details %#", async (payload) => {
  const pending = readUpstream({
    settings: fixture(() => Response.json(payload)),
    entity: "sensor.synthetic_primary",
  });
  expect(await pending.catch((error: unknown) => error)).toEqual(
    new Error("Status upstream unavailable"),
  );
});

test.each([302, 401, 429, 503])(
  "upstream HTTP %s fails once without reflecting canaries",
  async (status) => {
    let calls = 0;
    const settings = fixture(() => {
      calls++;
      return new Response("synthetic-secret-canary", {
        status,
        headers: { location: "http://127.0.0.1:1/private" },
      });
    });
    expect(
      await readUpstream({ settings, entity: "sensor.synthetic_primary" }).catch(
        (error: unknown) => error,
      ),
    ).toEqual(new Error("Status upstream unavailable"));
    expect(calls).toBe(1);
  },
);

test.each([200, 500])("oversized upstream %s is bounded and redacted", async (status) => {
  const settings = fixture(() => new Response("synthetic-secret-canary".repeat(1000), { status }));
  expect(
    await readUpstream({ settings, entity: "sensor.synthetic_primary" }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("Status upstream unavailable"));
});

test("external cancellation and header deadline remain effective together", async () => {
  const settings = fixture(async () => {
    await Bun.sleep(200);
    return Response.json({ entity_id: "sensor.synthetic_primary", state: "on" });
  });
  const input = {
    settings: { ...settings, totalMs: 20 },
    entity: "sensor.synthetic_primary",
  };
  expect(
    await readUpstream({ ...input, signal: new AbortController().signal }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("Status upstream unavailable"));
  const controller = new AbortController();
  controller.abort();
  expect(
    await readUpstream({ ...input, signal: controller.signal }).catch((error: unknown) => error),
  ).toEqual(new Error("Status upstream unavailable"));
});

test("a cancelled read does not cancel later reads using the same runtime settings", async () => {
  const settings = fixture(() =>
    Response.json({ entity_id: "sensor.synthetic_primary", state: "on" }),
  );
  const controller = new AbortController();
  controller.abort();
  expect(
    await readUpstream({
      settings,
      entity: "sensor.synthetic_primary",
      signal: controller.signal,
    }).catch((error: unknown) => error),
  ).toEqual(new Error("Status upstream unavailable"));
  expect(await readUpstream({ settings, entity: "sensor.synthetic_primary" })).toEqual({
    entity_id: "sensor.synthetic_primary",
    state: "on",
  });
});

test("a stalled upstream body is cancelled within its body deadline", async () => {
  const settings = fixture(
    () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("{"));
          },
        }),
      ),
  );
  expect(
    await readUpstream({ settings, entity: "sensor.synthetic_primary" }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("Status upstream unavailable"));
});
