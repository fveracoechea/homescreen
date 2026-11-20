import { expect, spyOn, test } from "bun:test";
import { transport } from "./transport";

test("the live RPC transport rejects cross-origin and write authority, malformed responses and oversized bodies", async () => {
  Object.assign(globalThis, { location: new URL("http://127.0.0.1:3012/") });
  const wire = spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ ok: true }));
  try {
    expect(
      await transport("https://evil.example/media/catalog").catch((error: unknown) => error),
    ).toEqual(new Error("Invalid movie request"));
    expect(
      await transport("/media/catalog", { method: "POST" }).catch((error: unknown) => error),
    ).toEqual(new Error("Invalid movie request"));
    expect(await transport("/actions/synthetic-press").catch((error: unknown) => error)).toEqual(
      new Error("Invalid movie request"),
    );
    expect(wire).not.toHaveBeenCalled();
    expect((await transport("/media/catalog")).status).toBe(200);
    wire.mockResolvedValue(new Response("not-json"));
    expect(await transport("/media/catalog").catch((error: unknown) => error)).toEqual(
      new Error("Movie data is unavailable"),
    );
    wire.mockResolvedValue(
      new Response("x".repeat(262145), { headers: { "content-type": "application/json" } }),
    );
    expect(await transport("/media/catalog").catch((error: unknown) => error)).toEqual(
      new Error("Movie data is unavailable"),
    );
  } finally {
    wire.mockRestore();
  }
});
