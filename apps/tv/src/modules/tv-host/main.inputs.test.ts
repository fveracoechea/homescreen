import { expect, test } from "bun:test";
import { Effect, Stream } from "effect";
import { EffectTest } from "../../testing/effect-test";
import { TvHost } from "./main";
import type { inputSchema } from "./inputs";

const chooser = "luna://org.webosbrew.homechooser.service";
const deck = {
  inputId: "HDMI_5",
  id: "com.webos.app.hdmi5",
  label: "Deck",
  connected: true,
  params: { id: "uniqueId", value: "74001" },
};
const receiver = {
  inputId: "HDMI_7",
  id: "com.webos.app.hdmi7",
  label: "Receiver",
  connected: true,
  activate: false,
  signal: false,
  params: {},
};

test("Home Chooser snapshots keep input identity and launch parameters separate", async () => {
  const calls: { uri: string; parameters: unknown }[] = [];
  let cancelledSubscriptions = 0;
  class Bridge {
    onservicecallback = (_reply: string) => {};
    uri = "";
    call(uri: string, parameters: string) {
      this.uri = uri;
      calls.push({ uri, parameters: JSON.parse(parameters) });
      if (uri === `${chooser}/getInfo`) {
        this.onservicecallback('{"returnValue":true,"apiVersion":2,"root":true,"permitted":true}');
      } else if (uri === `${chooser}/listInputs`) {
        for (const inputs of [
          [deck, receiver, { ...receiver, inputId: "TV", id: "com.webos.app.livetv" }],
          [{ ...deck, connected: false, signal: false }],
        ]) {
          this.onservicecallback(JSON.stringify({ returnValue: true, subscribed: true, inputs }));
        }
      } else {
        this.onservicecallback('{"returnValue":true}');
      }
    }
    cancel() {
      if (this.uri === `${chooser}/listInputs`) cancelledSubscriptions += 1;
    }
  }
  await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      const snapshots = yield* host.inputs.pipe(Stream.take(2), Stream.runCollect);
      expect(snapshots).toEqual<readonly (readonly (typeof inputSchema.Encoded)[])[]>([
        [deck, receiver],
        [{ ...deck, connected: false, signal: false }],
      ]);
      for (const input of snapshots[0] ?? []) {
        yield* host.launch({ appId: input.id, params: input.params });
      }
    }),
  });
  expect(calls).toEqual([
    { uri: `${chooser}/getInfo`, parameters: {} },
    { uri: `${chooser}/listInputs`, parameters: { subscribe: true } },
    {
      uri: "luna://com.webos.applicationManager/launch",
      parameters: { id: "com.webos.app.hdmi5", params: { id: "uniqueId", value: "74001" } },
    },
    {
      uri: "luna://com.webos.applicationManager/launch",
      parameters: { id: "com.webos.app.hdmi7", params: {} },
    },
  ]);
  expect(cancelledSubscriptions).toBe(1);
});

test.each([
  [1, true, true, undefined, "HomeChooserApiUnsupported"],
  [2, false, true, undefined, "RequestDenied"],
  [2, true, false, undefined, "RequestDenied"],
  [2, true, true, "noPermission", "RequestDenied"],
  [2, true, true, "timeout", "TimedOut"],
] as const)(
  "input discovery at level %s with root %s, permission %s and response %s reports %s",
  async (level, root, permitted, code, reason) => {
    const calls: string[] = [];
    class Bridge {
      onservicecallback = (_reply: string) => {};
      call(uri: string) {
        calls.push(uri);
        this.onservicecallback(
          JSON.stringify(
            uri === `${chooser}/getInfo`
              ? { returnValue: true, apiVersion: level, root, permitted }
              : { returnValue: false, errorCode: code },
          ),
        );
      }
      cancel() {}
    }
    const failure = await EffectTest.run({
      layer: TvHost.layerNative(Bridge),
      effect: Effect.gen(function* () {
        const host = yield* TvHost;
        return yield* host.inputs.pipe(Stream.runCollect, Effect.flip);
      }),
    });
    expect(failure.reason).toBe(reason);
    expect(calls).toEqual(
      code === undefined ? [`${chooser}/getInfo`] : [`${chooser}/getInfo`, `${chooser}/listInputs`],
    );
  },
);

test("the native picker does not depend on Home Chooser and reports denial", async () => {
  const calls: { uri: string; parameters: unknown }[] = [];
  class Bridge {
    onservicecallback = (_reply: string) => {};
    call(uri: string, parameters: string) {
      calls.push({ uri, parameters: JSON.parse(parameters) });
      this.onservicecallback('{"returnValue":false}');
    }
    cancel() {}
  }
  const failure = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* host.openInputPicker.pipe(Effect.flip);
    }),
  });
  expect(failure.reason).toBe("RequestDenied");
  expect(calls).toEqual([
    { uri: "luna://com.webos.surfacemanager/showInputPicker", parameters: {} },
  ]);
});
