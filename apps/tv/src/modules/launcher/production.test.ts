import { expect, mock, test } from "bun:test";
import { Effect } from "effect";

await mock.module("../../env", () => ({ Env: { mode: "production" } }));
const { TvHost } = await import("../tv-host/main");

test.each(["auto", "demo", "runtime"] as const)(
  "production %s cannot report simulated installation or launch success",
  async (mode) => {
    const host = { document: {}, location: { search: "" } };
    const selection = TvHost.select(host, mode);
    expect(selection.kind).toBe("unsupported");
    // oxlint-disable-next-line tv-effect/boundary -- Exercise this production layer in isolation.
    const failure = await Effect.runPromise(
      Effect.gen(function* () {
        const tv = yield* TvHost;
        const check = yield* tv.check("netflix").pipe(Effect.flip);
        const launch = yield* tv.launch({ appId: "netflix" }).pipe(Effect.flip);
        return { check: check.reason, launch: launch.reason };
      }).pipe(Effect.provide(TvHost.layerFor(selection))),
    );
    expect(failure).toEqual({ check: "UnsupportedHost", launch: "UnsupportedHost" });
  },
);

test("production uses the real webOS bridge when available", async () => {
  const calls: string[] = [];
  const selection = TvHost.select({
    PalmSystem: {},
    PalmServiceBridge: class {
      onservicecallback = (_message: string) => {};
      call(uri: string) {
        calls.push(uri);
        this.onservicecallback('{"returnValue":true,"exist":false}');
      }
      cancel() {}
    },
  });
  expect(selection.kind).toBe("native");
  // oxlint-disable-next-line tv-effect/boundary -- Exercise this production layer in isolation.
  await Effect.runPromise(
    Effect.gen(function* () {
      const tv = yield* TvHost;
      yield* tv.launch({ appId: "netflix" });
    }).pipe(Effect.provide(TvHost.layerFor(selection))),
  );
  expect(calls).toEqual(["luna://com.webos.applicationManager/launch"]);
});

test("an explicit demo request cannot send native TV operations in production", () => {
  const selection = TvHost.select(
    {
      PalmSystem: {},
      PalmServiceBridge: class {
        onservicecallback = (_message: string) => {};
        call() {
          throw new Error("A demo must not call the TV");
        }
        cancel() {}
      },
    },
    "demo",
  );
  expect(selection.kind).toBe("unsupported");
});
