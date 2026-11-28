import { expect, mock, test } from "bun:test";

await mock.module("../../env", () => ({ Env: { mode: "production" } }));
const { adapterFor } = await import("./adapter");

test.each(["auto", "demo", "runtime"] as const)(
  "production %s cannot report simulated installation or launch success",
  async (mode) => {
    const adapter = adapterFor({ host: { document: {} }, mode });
    expect(adapter.kind).toBe("unsupported");
    const target = { appId: "netflix", signal: new AbortController().signal };
    expect(await adapter.check(target).catch((error: unknown) => error)).toEqual(
      new Error("This runtime does not support webOS app launches."),
    );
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
  expect(await adapter.check({ appId: "netflix", signal: new AbortController().signal })).toBe(
    "missing",
  );
  expect(calls).toEqual(["luna://com.webos.applicationManager/getAppLoadStatus"]);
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
