import { expect, mock, test } from "bun:test";
import { Effect, Exit, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { EffectTest } from "../../testing/effect-test";
import { TvHost } from "./main";

test("native Settings offers the installed LG All Settings app and launches it without parameters", async () => {
  const calls: { uri: string; parameters: unknown }[] = [];
  class Bridge {
    onservicecallback = (_message: string) => {};
    call(uri: string, parameters: string) {
      calls.push({ uri, parameters: JSON.parse(parameters) });
      this.onservicecallback('{"returnValue":true,"exist":true}');
    }
    cancel() {}
  }
  const destination = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      const destination = yield* host.allSettingsDestination;
      yield* host.openAllSettings;
      return destination;
    }),
  });
  expect(destination).toBe("allSettings");
  expect(calls).toEqual([
    {
      uri: "luna://com.webos.applicationManager/getAppLoadStatus",
      parameters: { appId: "com.palm.app.settings" },
    },
    {
      uri: "luna://com.webos.applicationManager/launch",
      parameters: { id: "com.palm.app.settings" },
    },
  ]);
});

test("Home Chooser reports its actual API, root, permission and Home selection", async () => {
  const calls: { uri: string; parameters: unknown }[] = [];
  class Bridge {
    onservicecallback = (_message: string) => {};
    call(uri: string, parameters: string) {
      calls.push({ uri, parameters: JSON.parse(parameters) });
      this.onservicecallback(
        '{"returnValue":true,"apiVersion":3,"root":true,"permitted":false,"isSelectedHome":false,"version":"0.3.0"}',
      );
    }
    cancel() {}
  }
  const info = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* host.homeInfo;
    }),
  });
  expect(info).toEqual({ apiVersion: 3, root: true, permitted: false, isSelectedHome: false });
  expect(calls).toEqual([
    { uri: "luna://org.webosbrew.homechooser.service/getInfo", parameters: {} },
  ]);
});

test.each([
  [true, "installed"],
  [false, "missing"],
] as const)(
  "native installation checks report %s as %s and release the bridge",
  async (exist, expected) => {
    const calls: { uri: string; parameters: string }[] = [];
    let cancelled = 0;
    class Bridge {
      onservicecallback = (_message: string) => {};
      call(uri: string, parameters: string) {
        calls.push({ uri, parameters });
        this.onservicecallback(JSON.stringify({ returnValue: true, exist, unrelated: 42 }));
      }
      cancel() {
        cancelled += 1;
      }
    }

    const status = await EffectTest.run({
      layer: TvHost.layerNative(Bridge),
      effect: Effect.gen(function* () {
        const host = yield* TvHost;
        return yield* host.check("youtube.leanback.v4");
      }),
    });
    expect(status).toBe(expected);
    expect(calls).toEqual([
      {
        uri: "luna://com.webos.applicationManager/getAppLoadStatus",
        parameters: '{"appId":"youtube.leanback.v4"}',
      },
    ]);
    expect(cancelled).toBe(1);
  },
);

function pendingBridge() {
  const request = Promise.withResolvers<(message: string) => void>();
  const cancel = mock(() => {});

  class Bridge {
    onservicecallback = (_message: string) => {};
    call() {
      request.resolve(this.onservicecallback);
    }
    cancel() {
      cancel();
    }
  }

  return { Bridge, request: request.promise, cancel };
}

test("native launch forwards the app ID and optional content target and releases the bridge", async () => {
  const calls: { uri: string; parameters: unknown }[] = [];
  const cancel = mock(() => {});
  class Bridge {
    onservicecallback = (_message: string) => {};
    call(uri: string, parameters: string) {
      calls.push({ uri, parameters: JSON.parse(parameters) });
      this.onservicecallback('{"returnValue":true}');
    }
    cancel() {
      cancel();
    }
  }

  await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      yield* host.launch({ appId: "netflix" });
      yield* host.launch({
        appId: "youtube.leanback.v4",
        params: { contentTarget: "v=X1aFkAkFASk" },
      });
    }),
  });
  expect(calls).toEqual([
    { uri: "luna://com.webos.applicationManager/launch", parameters: { id: "netflix" } },
    {
      uri: "luna://com.webos.applicationManager/launch",
      parameters: { id: "youtube.leanback.v4", params: { contentTarget: "v=X1aFkAkFASk" } },
    },
  ]);
  expect(cancel).toHaveBeenCalledTimes(2);
});

const appRequests = [
  ["installation check", (host: TvHost["Service"]) => host.check("netflix")],
  ["launch", (host: TvHost["Service"]) => host.launch({ appId: "netflix" })],
] as const;

test.each(appRequests)(
  "a pending %s times out at five seconds and cancels its bridge",
  async (_operation, requestApp) => {
    const { Bridge, request, cancel } = pendingBridge();
    const reason = await EffectTest.run({
      layer: TvHost.layerNative(Bridge),
      effect: Effect.gen(function* () {
        const host = yield* TvHost;
        const fiber = yield* requestApp(host).pipe(
          Effect.mapError((error) => error.reason),
          Effect.result,
          Effect.forkChild,
        );
        const callback = yield* Effect.promise(() => request);
        yield* TestClock.adjust("4999 millis");
        expect(cancel).not.toHaveBeenCalled();
        yield* TestClock.adjust("1 millis");
        const result = yield* Fiber.join(fiber);
        expect(cancel).toHaveBeenCalledTimes(1);
        callback('{"returnValue":true,"exist":true}');
        return result;
      }),
    });
    expect(reason).toMatchObject({ _tag: "Failure", failure: "TimedOut" });
    expect(cancel).toHaveBeenCalledTimes(1);
  },
);

test.each(appRequests)(
  "aborting a %s releases the bridge and ignores a late callback",
  async (_operation, requestApp) => {
    const { Bridge, request, cancel } = pendingBridge();
    const controller = new AbortController();
    Object.defineProperty(controller.signal, "throwIfAborted", { value: undefined });
    const pending = EffectTest.runExit({
      layer: TvHost.layerNative(Bridge),
      signal: controller.signal,
      effect: Effect.gen(function* () {
        const host = yield* TvHost;
        return yield* requestApp(host);
      }),
    });
    const callback = await request;
    controller.abort();
    expect(Exit.hasInterrupts(await pending)).toBe(true);
    expect(cancel).toHaveBeenCalledTimes(1);
    callback('{"returnValue":true,"exist":false}');
    expect(cancel).toHaveBeenCalledTimes(1);
  },
);

test("only a successful boolean installation status can resolve a native check", async () => {
  const replies = [
    ["not JSON", "InvalidResponse"],
    ["null", "InvalidResponse"],
    ["{}", "InvalidResponse"],
    ['{"returnValue":true}', "InvalidInstallationStatus"],
    ['{"returnValue":true,"exist":"false"}', "InvalidInstallationStatus"],
    ['{"returnValue":false,"exist":false,"errorCode":-101}', "AppNotFound"],
    ['{"returnValue":false,"errorCode":-102}', "AppLocked"],
    ['{"returnValue":true,"exist":false,"errorCode":-103}', "SecurityRestricted"],
    ['{"returnValue":false,"errorCode":-104}', "SecurityRestricted"],
    ['{"returnValue":false,"errorCode":-106}', "UnsupportedAppType"],
    ['{"returnValue":false,"exist":false,"errorCode":-105}', "RequestDenied"],
    ['{"returnValue":true,"exist":false,"errorCode":null}', "RequestDenied"],
  ] as const;
  let reply = "";
  const cancel = mock(() => {});
  class Bridge {
    onservicecallback = (_message: string) => {};
    call() {
      this.onservicecallback(reply);
    }
    cancel() {
      cancel();
    }
  }

  await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      for (const [message, reason] of replies) {
        reply = message;
        const error = yield* host.check("netflix").pipe(Effect.flip);
        expect(error).toMatchObject({ _tag: "TvHost.TvHostError", reason });
      }
    }),
  });
  expect(cancel).toHaveBeenCalledTimes(replies.length);
});

test.each([
  ["not JSON", "InvalidResponse"],
  ["null", "InvalidResponse"],
  ["{}", "InvalidResponse"],
  ['{"returnValue":false,"errorCode":-101}', "AppNotFound"],
  ['{"returnValue":false,"errorCode":-102}', "AppLocked"],
  ['{"returnValue":true,"errorCode":-103}', "SecurityRestricted"],
  ['{"returnValue":false,"errorCode":-104}', "SecurityRestricted"],
  ['{"returnValue":false,"errorCode":-105}', "RequestDenied"],
  ['{"returnValue":false,"errorCode":-106}', "UnsupportedAppType"],
  ['{"returnValue":false}', "RequestDenied"],
] as const)("native launch maps %s to a typed %s failure", async (reply, reason) => {
  const cancel = mock(() => {});
  class Bridge {
    onservicecallback = (_message: string) => {};
    call() {
      this.onservicecallback(reply);
    }
    cancel() {
      cancel();
    }
  }

  const failure = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* host.launch({ appId: "netflix" }).pipe(Effect.flip);
    }),
  });
  expect(failure).toMatchObject({ _tag: "TvHost.TvHostError", reason });
  expect(cancel).toHaveBeenCalledTimes(1);
});

test.each(appRequests)(
  "a failed %s still releases its bridge when cancel throws",
  async (_operation, requestApp) => {
    const cancel = mock(() => {
      throw new Error("cancel failed");
    });
    class Bridge {
      onservicecallback = (_message: string) => {};
      call() {
        throw new Error("call failed");
      }
      cancel() {
        cancel();
      }
    }

    const failure = await EffectTest.run({
      layer: TvHost.layerNative(Bridge),
      effect: Effect.gen(function* () {
        const host = yield* TvHost;
        return yield* requestApp(host).pipe(Effect.flip);
      }),
    });
    expect(failure.reason).toBe("BridgeFailed");
    expect(cancel).toHaveBeenCalledTimes(1);
  },
);
