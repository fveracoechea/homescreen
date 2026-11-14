import { afterEach, expect, test } from "bun:test";
import { Http } from "./main";

const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

function fixture(handler: (request: Request) => Response | Promise<Response>) {
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: handler });
  servers.push(server);
  return server.url.origin;
}

function streamed(first: string, last: string, delay: number) {
  let timer: ReturnType<typeof setTimeout>;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(first));
      timer = setTimeout(() => {
        controller.enqueue(new TextEncoder().encode(last));
        controller.close();
      }, delay);
    },
    cancel() {
      clearTimeout(timer);
    },
  });
}

test("bounded transport returns a complete success body and rejects HTTP errors without secrets or retries", async () => {
  let calls = 0;
  const origin = fixture(() => {
    calls++;
    return new Response("synthetic-secret", { status: 503, statusText: "synthetic-secret" });
  });
  const fetch = Http.createTransport({ origin });
  expect(await fetch(`${origin}/`).catch((error: unknown) => error)).toEqual(
    new Error("HTTP request failed"),
  );
  expect(calls).toBe(1);
  const success = fixture(() => Response.json({ state: "on" }));
  expect(await (await Http.createTransport({ origin: success })(success)).text()).toBe(
    '{"state":"on"}',
  );
});

test("the total deadline includes waiting for headers even with an external signal", async () => {
  const origin = fixture(async () => {
    await Bun.sleep(250);
    return new Response("late");
  });
  const fetch = Http.createTransport({ origin, totalMs: 30 });
  expect(
    await fetch(origin, { signal: new AbortController().signal }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
});

test("a body deadline rejects a body that stops after its first byte", async () => {
  const origin = fixture(() => new Response(streamed("x", "late", 250)));
  const fetch = Http.createTransport({ origin, totalMs: 1000, bodyMs: 30 });
  expect(await fetch(origin).catch((error: unknown) => error)).toEqual(
    new Error("HTTP request failed"),
  );
});

test.each([200, 503])(
  "streamed status %s bodies are limited without trusting content-length",
  async (status) => {
    const origin = fixture(() => new Response(streamed("12345678", "9", 10), { status }));
    const fetch = Http.createTransport({ origin, maxSuccessBytes: 8, maxErrorBytes: 8 });
    expect(await fetch(origin).catch((error: unknown) => error)).toEqual(
      new Error("HTTP request failed"),
    );
  },
);

test("the byte limit applies after decompression", async () => {
  const origin = fixture(
    () => new Response(Bun.gzipSync("x".repeat(2048)), { headers: { "content-encoding": "gzip" } }),
  );
  const fetch = Http.createTransport({ origin, maxSuccessBytes: 128 });
  expect(await fetch(origin).catch((error: unknown) => error)).toEqual(
    new Error("HTTP request failed"),
  );
});

test("a configured origin cannot forward to another origin or follow redirects", async () => {
  let calls = 0;
  const other = fixture(() => {
    calls++;
    return new Response("private");
  });
  const origin = fixture(() => Response.redirect(other));
  const fetch = Http.createTransport({ origin });
  expect(await fetch(other).catch((error: unknown) => error)).toEqual(
    new Error("HTTP request failed"),
  );
  expect(await fetch(origin).catch((error: unknown) => error)).toEqual(
    new Error("HTTP request failed"),
  );
  expect(
    await fetch(origin, { method: "POST", body: "private" }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(calls).toBe(0);
});

test("configuration rejects insecure non-loopback origins and invalid limits", () => {
  expect(() => Http.createTransport({ origin: "http://example.invalid" })).toThrow(
    "Invalid HTTP configuration",
  );
  expect(() => Http.createTransport({ origin: "https://user:secret@example.invalid" })).toThrow(
    "Invalid HTTP configuration",
  );
  expect(() => Http.createTransport({ origin: "https://example.invalid/path" })).toThrow(
    "Invalid HTTP configuration",
  );
  expect(() => Http.createTransport({ origin: "not a URL" })).toThrow("Invalid HTTP configuration");
  expect(() => Http.createTransport({ origin: "http://127.0.0.1", totalMs: 0 })).toThrow(
    "Invalid HTTP configuration",
  );
});

test("the total deadline remains active while the body is read", async () => {
  const origin = fixture(async () => {
    await Bun.sleep(80);
    return new Response(streamed("x", "late", 180));
  });
  const fetch = Http.createTransport({ origin, totalMs: 140, bodyMs: 1000 });
  expect(await fetch(origin).catch((error: unknown) => error)).toEqual(
    new Error("HTTP request failed"),
  );
});

test("external cancellation reaches a body read and a pre-aborted request sends nothing", async () => {
  let calls = 0;
  const origin = fixture(() => {
    calls++;
    return new Response(streamed("x", "late", 250));
  });
  const fetch = Http.createTransport({ origin, totalMs: 1000, bodyMs: 1000 });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("synthetic-secret"), 30);
  try {
    expect(
      await fetch(new Request(origin, { signal: controller.signal })).catch(
        (error: unknown) => error,
      ),
    ).toEqual(new Error("HTTP request failed"));
  } finally {
    clearTimeout(timer);
  }
  expect(
    await fetch(origin, { signal: AbortSignal.abort("synthetic-secret") }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("HTTP request failed"));
  expect(calls).toBe(1);
});

test("exact byte limits accept complete bodies and error overflow rejects before a later stall", async () => {
  const origin = fixture(() => new Response("éé"));
  const fetch = Http.createTransport({ origin, maxSuccessBytes: 4 });
  expect(await (await fetch(new URL(origin))).text()).toBe("éé");
  const errorOrigin = fixture(() => new Response(streamed("12345", "late", 500), { status: 503 }));
  const errorFetch = Http.createTransport({
    origin: errorOrigin,
    maxErrorBytes: 4,
    totalMs: 2000,
    bodyMs: 2000,
  });
  const start = performance.now();
  expect(await errorFetch(errorOrigin).catch((error: unknown) => error)).toEqual(
    new Error("HTTP request failed"),
  );
  expect(performance.now() - start).toBeLessThan(300);
});

test("a genuinely stalled header response is bounded independently of external cancellation", async () => {
  const origin = fixture(() => new Promise<Response>(() => {}));
  const fetch = Http.createTransport({ origin, totalMs: 30 });
  const start = performance.now();
  expect(
    await fetch(origin, { signal: AbortSignal.timeout(700) }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(performance.now() - start).toBeLessThan(400);
});

test("a permanently stalled error body is bounded and cancelled", async () => {
  const origin = fixture(
    () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array([120]));
          },
        }),
        { status: 503 },
      ),
  );
  const fetch = Http.createTransport({ origin, totalMs: 2000, bodyMs: 30 });
  const start = performance.now();
  expect(
    await fetch(origin, { signal: AbortSignal.timeout(700) }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(performance.now() - start).toBeLessThan(400);
});

test("a fetch-compatible transport preserves successful status and no-content bodies", async () => {
  const origin = fixture(() => new Response(null, { status: 204 }));
  const response = await Http.createTransport({ origin })(origin);
  expect(response.status).toBe(204);
  expect(await response.text()).toBe("");
});

test("non-read methods cannot cause upstream side effects", async () => {
  let calls = 0;
  const origin = fixture(() => {
    calls++;
    return new Response("accepted");
  });
  const fetch = Http.createTransport({ origin });
  expect(
    await fetch(origin, { method: "POST", body: "private" }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(calls).toBe(0);
});

test("successful content types survive buffering without forwarding upstream headers", async () => {
  const origin = fixture(
    () =>
      new Response("plain", {
        headers: { "content-type": "text/plain", "x-private": "synthetic-secret" },
      }),
  );
  const response = await Http.createTransport({ origin })(origin);
  expect(response.headers.get("content-type")).toBe("text/plain");
  expect(response.headers.get("x-private")).toBeNull();
  expect(await response.text()).toBe("plain");
});

test("explicit synthetic CA trust works without disabling certificate verification", async () => {
  const keyPath = `/tmp/opencode/host-http-synthetic-${crypto.randomUUID()}.pem`;
  try {
    const generated = Bun.spawnSync(
      [
        "openssl",
        "req",
        "-x509",
        "-newkey",
        "ec",
        "-pkeyopt",
        "ec_paramgen_curve:prime256v1",
        "-nodes",
        "-keyout",
        keyPath,
        "-days",
        "1",
        "-subj",
        "/CN=127.0.0.1",
        "-addext",
        "subjectAltName=IP:127.0.0.1",
      ],
      { stderr: "pipe" },
    );
    expect(generated.exitCode).toBe(0);
    const cert = generated.stdout.toString();
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      tls: { key: await Bun.file(keyPath).text(), cert },
      fetch() {
        return Response.json({ state: "on" });
      },
    });
    servers.push(server);
    const origin = server.url.origin;
    expect(await Http.createTransport({ origin })(origin).catch((error: unknown) => error)).toEqual(
      new Error("HTTP request failed"),
    );
    const response = await Http.createTransport({ origin, ca: cert })(origin);
    expect(await response.text()).toBe('{"state":"on"}');
    expect(() => Http.createTransport({ origin, ca: "" })).toThrow("Invalid HTTP configuration");
  } finally {
    await Bun.file(keyPath).delete();
  }
});
