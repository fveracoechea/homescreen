import { expect, mock, test } from "bun:test";
import { Effect } from "effect";

await mock.module("../../env", () => ({ Env: { mode: "production" } }));
const { adapterFor } = await import("./adapter");
const { TvHost } = await import("../tv-host/main");

test.each(["auto", "demo", "runtime"] as const)(
  "production %s cannot report simulated installation or launch success",
  async (mode) => {
    const host = { document: {}, location: { search: "" } };
    const adapter = adapterFor({ host, mode });
    expect(adapter.kind).toBe("unsupported");
    const target = { appId: "netflix", signal: new AbortController().signal };
    // oxlint-disable-next-line tv-effect/boundary -- Exercise this production layer in isolation.
    const failure = await Effect.runPromise(
      Effect.gen(function* () {
        const tv = yield* TvHost;
        return yield* tv.check(target.appId).pipe(Effect.flip);
      }).pipe(Effect.provide(TvHost.layerFor(TvHost.select(host, mode)))),
    );
    expect(failure.reason).toBe("UnsupportedHost");
    expect(await adapter.launch(target).catch((error: unknown) => error)).toEqual(
      new Error("This runtime does not support webOS app launches."),
    );
  },
);

test("production uses the real webOS bridge when available", async () => {
  const calls: string[] = [];
  const adapter = adapterFor({
    mode: "auto",
    host: {
      document: {},
      PalmSystem: {},
      PalmServiceBridge: class {
        onservicecallback = (_message: string) => {};
        call(uri: string) {
          calls.push(uri);
          this.onservicecallback('{"returnValue":true,"exist":false}');
        }
        cancel() {}
      },
    },
  });
  expect(adapter.kind).toBe("native");
  await adapter.launch({ appId: "netflix", signal: new AbortController().signal });
  expect(calls).toEqual(["luna://com.webos.applicationManager/launch"]);
});

test("an explicit demo request cannot send native TV operations in production", () => {
  const adapter = adapterFor({
    mode: "demo",
    host: {
      document: {},
      PalmSystem: {},
      PalmServiceBridge: class {
        onservicecallback = (_message: string) => {};
        call() {
          throw new Error("A demo must not call the TV");
        }
        cancel() {}
      },
    },
  });
  expect(adapter.kind).toBe("unsupported");
});
