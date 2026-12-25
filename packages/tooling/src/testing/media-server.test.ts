import { expect, test } from "bun:test";
import { serveMediaFixture, setupMediaFixture } from "./media-server";

test("failed fixture setup closes the acquired upstream", async () => {
  const failure = new Error("could not start RPC");
  const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
  try {
    await expect(
      setupMediaFixture((resources) => {
        resources.defer(() => upstream.stop(true));
        throw failure;
      }),
    ).rejects.toThrow(failure);
    await expect(fetch(upstream.url)).rejects.toThrow();
  } finally {
    await upstream.stop(true);
  }
});

test("failed RPC disposal still closes the fixture and upstream", async () => {
  const failure = new Error("could not dispose RPC");
  const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
  const stopped: string[] = [];
  try {
    const fixture = await setupMediaFixture((resources) => {
      resources.defer(() => upstream.stop(true));
      resources.defer(() => {
        stopped.push("rpc");
        return Promise.reject(failure);
      });
      const listener = serveMediaFixture({
        fileUrl: "file:///tmp/opencode/detail-fixture.html",
        respond: () => fetch(upstream.url),
      });
      resources.defer(async () => {
        stopped.push("fixture");
        await listener.stop();
      });
      return { url: new URL("/media/rpc", listener.url) };
    });
    expect((await fetch(fixture.url)).ok).toBe(true);
    await expect(fixture.stop()).rejects.toThrow(failure);
    expect(stopped).toEqual(["fixture", "rpc"]);
    await expect(fetch(fixture.url)).rejects.toThrow();
    await expect(fetch(upstream.url)).rejects.toThrow();
  } finally {
    await upstream.stop(true);
  }
});
