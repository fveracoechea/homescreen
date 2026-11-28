import { expect, jest, test } from "bun:test";
import { Window } from "happy-dom";
import { adapterFor } from "./adapter";

test("native checks and launches work without post-webOS-23 cancellation APIs and use documented arguments", async () => {
  const host = new Window();
  const calls: { uri: string; parameters: unknown }[] = [];
  let cancelled = 0;
  Object.assign(host, {
    PalmSystem: {},
    PalmServiceBridge: function () {
      return {
        onservicecallback: (_message: string) => {},
        call(uri: string, parameters: string) {
          calls.push({ uri, parameters: JSON.parse(parameters) });
          this.onservicecallback(JSON.stringify({ returnValue: true, exist: true }));
        },
        cancel() {
          cancelled += 1;
        },
      };
    },
  });
  const adapter = adapterFor({ host, mode: "auto" });
  const input = { appId: "youtube.leanback.v4", signal: new AbortController().signal };
  Object.defineProperty(input.signal, "throwIfAborted", { value: undefined });
  expect(adapter.kind).toBe("native");
  expect(await adapter.check(input)).toBe("installed");
  await adapter.launch(input);
  expect(calls).toEqual([
    {
      uri: "luna://com.webos.applicationManager/getAppLoadStatus",
      parameters: { appId: "youtube.leanback.v4" },
    },
    {
      uri: "luna://com.webos.applicationManager/launch",
      parameters: { id: "youtube.leanback.v4" },
    },
  ]);
  expect(cancelled).toBe(2);
  await host.happyDOM.close();
});

test("only a successful boolean negative establishes absence; malformed and denied checks reject", async () => {
  const host = new Window();
  let response = '{"returnValue":true,"exist":false}';
  Object.assign(host, {
    PalmSystem: {},
    PalmServiceBridge: function () {
      return {
        onservicecallback: (_message: string) => {},
        call() {
          this.onservicecallback(response);
        },
        cancel() {},
      };
    },
  });
  const adapter = adapterFor({ host, mode: "auto" });
  const input = { appId: "youtube.leanback.v4", signal: new AbortController().signal };
  try {
    expect(await adapter.check(input)).toBe("missing");
    for (const invalid of [
      "not json",
      "null",
      "{}",
      '{"returnValue":true}',
      '{"returnValue":true,"exist":"false"}',
      '{"returnValue":false,"exist":false,"errorCode":-1}',
      '{"returnValue":true,"exist":false,"errorCode":-103}',
    ]) {
      response = invalid;
      const failure = await adapter.check(input).catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(Error);
    }
    for (const [code, message] of [
      [-101, "not found"],
      [-102, "locked"],
      [-103, "security"],
      [-104, "security"],
      [-106, "app type"],
      [-1, "permission"],
    ] as const) {
      response = JSON.stringify({ returnValue: false, errorCode: code });
      const failure = await adapter.launch(input).catch((error: unknown) => error);
      expect(failure instanceof Error ? failure.message : "").toContain(message);
    }
  } finally {
    await host.happyDOM.close();
  }
});

test("native checks cancel on abort and timeout, ignoring callbacks after cancellation", async () => {
  const host = { document: {} };
  let callback: (message: string) => void = () => {};
  let cancelled = 0;
  Object.assign(host, {
    PalmSystem: {},
    PalmServiceBridge: function () {
      return {
        onservicecallback: (_message: string) => {},
        call() {
          callback = this.onservicecallback;
        },
        cancel() {
          cancelled += 1;
        },
      };
    },
  });
  const adapter = adapterFor({ host, mode: "runtime" });
  const controller = new AbortController();
  try {
    const pending = adapter
      .check({ appId: "youtube.leanback.v4", signal: controller.signal })
      .catch((error: unknown) => error);
    controller.abort(new Error("cancelled"));
    callback('{"returnValue":true,"exist":true}');
    expect(await pending).toEqual(new Error("cancelled"));
    expect(cancelled).toBe(1);
    jest.useFakeTimers();
    const timed = adapter
      .launch({
        appId: "youtube.leanback.v4",
        signal: new AbortController().signal,
      })
      .catch((error: unknown) => error);
    jest.advanceTimersByTime(5000);
    expect(await timed).toEqual(new Error("TV request timed out. Try again."));
    callback('{"returnValue":true}');
    expect(cancelled).toBe(2);
  } finally {
    jest.useRealTimers();
  }
});
