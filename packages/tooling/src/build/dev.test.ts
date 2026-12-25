import { expect, test } from "bun:test";
import { startDev } from "./dev";
import { createMediaProxy } from "./media-proxy";

test("the local preview forwards only admitted RPC posts to its media server", async () => {
  const calls: string[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      calls.push(await request.text());
      expect(request.method).toBe("POST");
      expect(request.headers.get("content-type")).toBe("application/json");
      expect(request.headers.has("authorization")).toBe(false);
      return Response.json({ ok: true });
    },
  });
  try {
    const preview = await startDev(0, upstream.port);
    try {
      const url = new URL("/media/rpc", preview.url);
      const init = {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "never forward" },
        body: "{}",
      };
      const response = await fetch(url, init);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toEqual({ ok: true });
      expect((await fetch(new URL("/media/discovery", preview.url))).status).toBe(404);
      expect((await fetch(url)).status).toBe(405);
      expect((await fetch(url, { ...init, body: "x".repeat(4097) })).status).toBe(413);
      expect(
        (
          await fetch(url, {
            ...init,
            headers: { ...init.headers, origin: "http://foreign.test" },
          })
        ).status,
      ).toBe(403);
      expect(calls).toEqual(["{}"]);
    } finally {
      await preview.stop();
    }
  } finally {
    await upstream.stop(true);
  }
});

test("dev and proxy options reject invalid ports while only the preview accepts zero", async () => {
  for (const port of [-1, 1.5, 65536, Number.NaN, Number.POSITIVE_INFINITY]) {
    await expect(startDev(port, 1)).rejects.toThrow(/"PORT"/);
    expect(() => createMediaProxy(port)).toThrow(/"MEDIA_PORT"/);
  }
  expect(() => createMediaProxy(0)).toThrow();
  expect(() => createMediaProxy(1)).not.toThrow();
  expect(() => createMediaProxy(65535)).not.toThrow();

  const preview = await startDev(0);
  try {
    expect(Number(preview.url.port)).toBeGreaterThan(0);
  } finally {
    await preview.stop();
  }
});

test("the preview forwards only the exact media recovery hint with the original RPC body", async () => {
  const recoveryHeader = "homescreen-media-recovery";
  const rpcBody = [
    {
      _tag: "Exit",
      requestId: 0,
      exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "WeatherUnavailable" } }] },
    },
  ];
  let upstreamHint = "";
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      return Response.json(rpcBody, {
        headers: {
          ...(upstreamHint ? { [recoveryHeader]: upstreamHint } : {}),
          "cache-control": "public",
          "set-cookie": "private=1",
          "x-provider-detail": "private",
        },
      });
    },
  });
  try {
    const preview = await startDev(0, upstream.port);
    try {
      for (const hint of ["retry", "", "Retry", "retry, retry", "private provider detail"]) {
        upstreamHint = hint;
        const response = await fetch(new URL("/media/rpc", preview.url), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            _tag: "Request",
            id: 0,
            tag: "Weather",
            payload: {},
            headers: [],
          }),
        });
        expect(response.status).toBe(200);
        expect(response.headers.get(recoveryHeader)).toBe(hint === "retry" ? "retry" : null);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(response.headers.get("x-content-type-options")).toBe("nosniff");
        expect(response.headers.has("set-cookie")).toBe(false);
        expect(response.headers.has("x-provider-detail")).toBe(false);
        expect(await response.json()).toEqual(rpcBody);
      }
    } finally {
      await preview.stop();
    }
  } finally {
    await upstream.stop(true);
  }
});
