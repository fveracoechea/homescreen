/* oxlint-disable tv-effect/boundary -- Exercise the native layer without the app runtime. */
import { expect, mock, test } from "bun:test";
import { Effect, Exit, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { TvHost } from "./main";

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

    const status = await Effect.runPromise(
      Effect.gen(function* () {
        const host = yield* TvHost;
        return yield* host.check("youtube.leanback.v4");
      }).pipe(Effect.provide(TvHost.layerNative(Bridge))),
    );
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

test("a pending installation check times out at five seconds and cancels its bridge", async () => {
  const { Bridge, request, cancel } = pendingBridge();
  const reason = await Effect.runPromise(
    Effect.gen(function* () {
      const host = yield* TvHost;
      const fiber = yield* host.check("netflix").pipe(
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
    }).pipe(Effect.provide([TvHost.layerNative(Bridge), TestClock.layer()])),
  );
  expect(reason).toMatchObject({ _tag: "Failure", failure: "TimedOut" });
  expect(cancel).toHaveBeenCalledTimes(1);
});

test("aborting an installation check releases the bridge and ignores a late callback", async () => {
  const { Bridge, request, cancel } = pendingBridge();
  const controller = new AbortController();
  Object.defineProperty(controller.signal, "throwIfAborted", { value: undefined });
  const pending = Effect.runPromiseExit(
    Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* host.check("netflix");
    }).pipe(Effect.provide(TvHost.layerNative(Bridge))),
    { signal: controller.signal },
  );
  const callback = await request;
  controller.abort();
  expect(Exit.hasInterrupts(await pending)).toBe(true);
  expect(cancel).toHaveBeenCalledTimes(1);
  callback('{"returnValue":true,"exist":false}');
  expect(cancel).toHaveBeenCalledTimes(1);
});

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

  await Effect.runPromise(
    Effect.gen(function* () {
      const host = yield* TvHost;
      for (const [message, reason] of replies) {
        reply = message;
        const error = yield* host.check("netflix").pipe(Effect.flip);
        expect(error).toMatchObject({ _tag: "TvHostError", reason });
      }
    }).pipe(Effect.provide(TvHost.layerNative(Bridge))),
  );
  expect(cancel).toHaveBeenCalledTimes(replies.length);
});

test("a bridge call failure still releases the bridge when cancel throws", async () => {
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

  const failure = await Effect.runPromise(
    Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* host.check("netflix").pipe(Effect.flip);
    }).pipe(Effect.provide(TvHost.layerNative(Bridge))),
  );
  expect(failure.reason).toBe("BridgeFailed");
  expect(cancel).toHaveBeenCalledTimes(1);
});
