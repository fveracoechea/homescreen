import { afterEach, expect, test } from "bun:test";
import { Actions } from "./main";
import { certificate } from "../access/security.fixture";

const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});
function fixture(handler: (request: Request) => Response | Promise<Response>) {
  let calls = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      calls++;
      return handler(request);
    },
  });
  servers.push(server);
  const settings = Actions.parseConfig({
    origin: server.url.origin,
    token: "synthetic-action-upstream-secret",
    entity: "input_button.synthetic_primary",
    totalMs: 100,
    bodyMs: 40,
  });
  return { settings, calls: () => calls };
}
const request = (signal?: AbortSignal) =>
  new Request("https://127.0.0.1/actions/synthetic-press", {
    method: "POST",
    ...(signal ? { signal } : {}),
  });

test("direct execution uses only the validated synthetic operation and credential", async () => {
  const f = fixture(async (incoming) => {
    expect(incoming.method).toBe("POST");
    expect(new URL(incoming.url).pathname).toBe("/api/services/input_button/press");
    expect(incoming.headers.get("authorization")).toBe(`Bearer ${f.settings.token}`);
    expect(await incoming.json()).toEqual({ entity_id: "input_button.synthetic_primary" });
    return Response.json([]);
  });
  await Promise.resolve(
    expect(
      Actions.execute({ settings: f.settings, request: request(), isCurrent: () => true }),
    ).resolves.toEqual({
      outcome: "accepted",
    }),
  );
  expect(
    await Actions.execute({ settings: f.settings, request: request(), isCurrent: () => true }),
  ).toEqual({
    outcome: "accepted",
  });
  expect(f.calls()).toBe(2);
});

test("execution submits over configured TLS trust without accepting an untrusted peer", async () => {
  const tls = await certificate();
  const requests: string[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    tls,
    async fetch(incoming) {
      requests.push(incoming.headers.get("authorization") ?? "");
      expect(await incoming.json()).toEqual({ entity_id: "input_button.synthetic_primary" });
      return Response.json([]);
    },
  });
  servers.push(upstream);
  const settings = Actions.parseConfig({
    origin: upstream.url.origin,
    token: "synthetic-action-upstream-secret",
    entity: "input_button.synthetic_primary",
  });
  await Promise.resolve(
    expect(
      Actions.execute({ settings, request: request(), isCurrent: () => true }),
    ).resolves.toEqual({ outcome: "unknown" }),
  );
  expect(requests).toEqual([]);
  await Promise.resolve(
    expect(
      Actions.execute({
        settings: { ...settings, ca: tls.cert },
        request: request(),
        isCurrent: () => true,
      }),
    ).resolves.toEqual({ outcome: "accepted" }),
  );
  expect(requests).toEqual(["Bearer synthetic-action-upstream-secret"]);
});

test("the capability rejects revoked, cancelled and invalid requests before submission", async () => {
  const f = fixture(() => Response.json([]));
  expect(
    await Actions.execute({ settings: f.settings, request: request(), isCurrent: () => false }),
  ).toEqual({
    outcome: "not_submitted",
  });
  expect(
    await Actions.execute({
      settings: f.settings,
      request: request(AbortSignal.abort()),
      isCurrent: () => true,
    }),
  ).toEqual({
    outcome: "not_submitted",
  });
  for (const invalid of [
    new Request("https://127.0.0.1/actions/synthetic-press"),
    new Request("https://127.0.0.1/actions/synthetic-press?service=forbidden", { method: "POST" }),
    new Request("https://127.0.0.1/actions/synthetic-press", { method: "POST", body: "{}" }),
    new Request("https://127.0.0.1/actions/unknown", { method: "POST" }),
  ])
    expect(
      await Actions.execute({ settings: f.settings, request: invalid, isCurrent: () => true }),
    ).toEqual({
      outcome: "not_submitted",
    });
  expect(
    await Actions.execute({ settings: undefined, request: request(), isCurrent: () => true }),
  ).toEqual({
    outcome: "not_submitted",
  });
  expect(f.calls()).toBe(0);
});

test.each([
  () => Response.json({ accepted: true }),
  () => Response.json([{ entity_id: "input_button.other", state: "on" }]),
  () => new Response("secret-canary", { status: 503 }),
  () => new Response("{broken"),
  () => Response.redirect("http://127.0.0.1:1/forbidden"),
  () => new Response("x".repeat(513)),
  () => new Response(Bun.gzipSync("x".repeat(1024)), { headers: { "content-encoding": "gzip" } }),
  async () => {
    await Bun.sleep(150);
    return Response.json([]);
  },
  () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("["));
        },
      }),
    ),
])("failures after submission report only unknown without retry %#", async (handler) => {
  const f = fixture(handler);
  expect(
    await Actions.execute({ settings: f.settings, request: request(), isCurrent: () => true }),
  ).toEqual({
    outcome: "unknown",
  });
  expect(f.calls()).toBe(1);
});

test("revocation after submission cannot undo accepted work or cause replay", async () => {
  let current = true;
  const f = fixture(() => {
    current = false;
    return Response.json([]);
  });
  expect(
    await Actions.execute({ settings: f.settings, request: request(), isCurrent: () => current }),
  ).toEqual({
    outcome: "accepted",
  });
  expect(
    await Actions.execute({ settings: f.settings, request: request(), isCurrent: () => current }),
  ).toEqual({
    outcome: "not_submitted",
  });
  expect(f.calls()).toBe(1);
});

test("cancellation after submission aborts the upstream and leaves an unknown outcome", async () => {
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<string>();
  const f = fixture((incoming) => {
    incoming.signal.addEventListener("abort", () => cancelled.resolve("cancelled"), { once: true });
    started.resolve();
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("["));
        },
      }),
    );
  });
  const controller = new AbortController();
  const pending = Actions.execute({
    settings: f.settings,
    request: request(controller.signal),
    isCurrent: () => true,
  });
  await started.promise;
  controller.abort();
  expect(await pending).toEqual({ outcome: "unknown" });
  expect(await Promise.race([cancelled.promise, Bun.sleep(200).then(() => "not cancelled")])).toBe(
    "cancelled",
  );
  expect(f.calls()).toBe(1);
});
