import { expect, test } from "bun:test";
import { Effect, Stream } from "effect";
import { EffectTest } from "../../testing/effect-test";
import { TvHost } from "./main";

test("level one lists visible apps without treating removable as installed classification", async () => {
  const calls: { method: string; params: unknown }[] = [];
  class Bridge {
    onservicecallback = (_message: string) => {};
    call(uri: string, parameters: string) {
      const method = uri.slice(uri.lastIndexOf("/") + 1);
      calls.push({ method, params: JSON.parse(parameters) });
      const reply =
        method === "getInfo"
          ? { returnValue: true, apiVersion: 1, root: true, permitted: true }
          : {
              returnValue: true,
              apiVersion: 1,
              apps: [{ id: "moonlight", title: "Moonlight", removable: true, visible: true }],
            };
      this.onservicecallback(JSON.stringify(reply));
    }
    cancel() {}
  }
  const snapshots = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* Stream.runCollect(host.apps);
    }),
  });
  expect(snapshots).toEqual([
    {
      apps: [{ appId: "moonlight", name: "Moonlight", classification: "unknown" }],
      installedIds: new Set(["moonlight"]),
      shortcutsKnown: false,
    },
  ]);
  expect(calls).toEqual([
    { method: "getInfo", params: {} },
    { method: "listApps", params: {} },
  ]);
});

test("discovery rejects a snapshot with an invalid app ID", async () => {
  class Bridge {
    onservicecallback = (_message: string) => {};
    call(uri: string) {
      this.onservicecallback(
        uri.endsWith("/getInfo")
          ? '{"returnValue":true,"apiVersion":1,"root":true,"permitted":true}'
          : '{"returnValue":true,"apps":[{"id":"bad id","title":"Invalid","visible":true}]}',
      );
    }
    cancel() {}
  }
  const result = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* Stream.runCollect(host.apps).pipe(Effect.result);
    }),
  });
  expect(result).toMatchObject({ _tag: "Failure", failure: { reason: "InvalidResponse" } });
});

test.each(["listApps", "listLaunchPoints"])(
  "%s reports native inventory timeouts",
  async (method) => {
    class Bridge {
      onservicecallback = (_message: string) => {};
      call(uri: string) {
        const reply = uri.endsWith("/getInfo")
          ? { returnValue: true, apiVersion: 3, root: true, permitted: true }
          : uri.endsWith(`/${method}`)
            ? { returnValue: false, errorCode: "timeout" }
            : { returnValue: true, subscribed: true, apps: [], launchPoints: [] };
        this.onservicecallback(JSON.stringify(reply));
      }
      cancel() {}
    }
    const result = await EffectTest.run({
      layer: TvHost.layerNative(Bridge),
      effect: Effect.gen(function* () {
        const host = yield* TvHost;
        return yield* host.apps.pipe(Stream.runCollect, Effect.flip);
      }),
    });
    expect(result.reason).toBe("TimedOut");
  },
);

test("Home Chooser shares a pending capability request and refreshes the next read", async () => {
  let requests = 0;
  class Bridge {
    onservicecallback = (_message: string) => {};
    call() {
      requests += 1;
      queueMicrotask(() => {
        this.onservicecallback('{"returnValue":true,"apiVersion":2,"root":true,"permitted":true}');
      });
    }
    cancel() {}
  }
  await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      const pair = yield* Effect.all([host.homeInfo, host.homeInfo], { concurrency: 2 });
      expect(pair.map(({ apiVersion }) => apiVersion)).toEqual([2, 2]);
      expect(requests).toBe(1);
      yield* host.homeInfo;
      expect(requests).toBe(2);
    }),
  });
});

test("level three watches both app lists and deduplicates default launch points", async () => {
  const subscriptions = new Map<string, (message: string) => void>();
  const cancelled = new Set<string>();
  class Bridge {
    onservicecallback = (_message: string) => {};
    method = "";
    call(uri: string, parameters: string) {
      this.method = uri.slice(uri.lastIndexOf("/") + 1);
      if (this.method === "getInfo") {
        this.onservicecallback('{"returnValue":true,"apiVersion":3,"root":true,"permitted":true}');
        return;
      }
      expect(JSON.parse(parameters)).toEqual({ subscribe: true });
      subscriptions.set(this.method, this.onservicecallback);
      if (subscriptions.size !== 2) return;
      subscriptions.get("listLaunchPoints")?.(
        JSON.stringify({
          returnValue: true,
          subscribed: true,
          launchPoints: [
            {
              id: "moonlight",
              launchPointId: "moonlight_default",
              lptype: "default",
              title: "Moonlight",
            },
            {
              id: "moonlight",
              launchPointId: "moonlight_shortcut",
              lptype: "bookmark",
              title: "Shortcut",
            },
            { id: "helper", launchPointId: "helper_default", lptype: "default", title: "Helper" },
          ],
        }),
      );
      subscriptions.get("listApps")?.(
        JSON.stringify({
          returnValue: true,
          subscribed: true,
          apps: [
            { id: "moonlight", systemApp: false },
            { id: "moonlight", title: "Duplicate Moonlight", systemApp: false },
            { id: "helper", systemApp: false, visible: false },
            { id: "untitled", title: " ", systemApp: false },
          ],
        }),
      );
    }
    cancel() {
      cancelled.add(this.method);
    }
  }
  const snapshots = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      return yield* host.apps.pipe(
        Stream.filter(({ apps }) => apps.length > 0),
        Stream.take(1),
        Stream.runCollect,
      );
    }),
  });
  expect(snapshots).toEqual([
    {
      apps: [
        { appId: "moonlight", name: "Moonlight", classification: "installed", homeShortcut: true },
      ],
      shortcutsKnown: true,
      installedIds: new Set(["moonlight", "helper", "untitled"]),
    },
  ]);
  expect(cancelled).toEqual(new Set(["getInfo", "listApps", "listLaunchPoints"]));
});

test("native icons are batched and individually optional without changing the launch ID", async () => {
  const apps = Array.from({ length: 65 }, (_, index) => ({
    id: `test.app${index}`,
    title: `TV App ${index}`,
    version: "1.0",
    largeIcon: "large.png",
    systemApp: false,
  }));
  const requests: unknown[] = [];
  const dataUrl = "data:image/png;base64,iVBORw0KGgo=";
  class Bridge {
    onservicecallback = (_message: string) => {};
    call(uri: string, parameters: string) {
      const method = uri.slice(uri.lastIndexOf("/") + 1);
      const payload: unknown = JSON.parse(parameters);
      switch (method) {
        case "getInfo":
          this.onservicecallback(
            '{"returnValue":true,"apiVersion":3,"root":true,"permitted":true}',
          );
          break;
        case "listApps":
          this.onservicecallback(JSON.stringify({ returnValue: true, subscribed: true, apps }));
          break;
        case "listLaunchPoints":
          this.onservicecallback('{"returnValue":true,"subscribed":true,"launchPoints":[]}');
          break;
        case "getIcons":
          requests.push(payload);
          this.onservicecallback(
            JSON.stringify({
              returnValue: true,
              icons:
                requests.length === 1
                  ? [
                      { mimeType: "image/png", dataUrl, byteLength: 8 },
                      { mimeType: "image/png", dataUrl: "file:///private/app.png", byteLength: 8 },
                      {
                        mimeType: "image/png",
                        dataUrl: "https://evil.invalid/tracker",
                        byteLength: 8,
                      },
                      ...Array.from({ length: 61 }, () => ({ errorCode: "noIcon" })),
                    ]
                  : [{ mimeType: "image/png", dataUrl, byteLength: 8 }],
            }),
          );
          break;
        case "launch":
          requests.push(payload);
          this.onservicecallback('{"returnValue":true}');
          break;
      }
    }
    cancel() {}
  }
  const icons = await EffectTest.run({
    layer: TvHost.layerNative(Bridge),
    effect: Effect.gen(function* () {
      const host = yield* TvHost;
      const [snapshot] = yield* host.apps.pipe(Stream.take(1), Stream.runCollect);
      expect(requests).toEqual([]);
      const visible = snapshot?.apps.flatMap(({ icon }) => (icon ? [icon] : [])) ?? [];
      const loaded = yield* host.readIcons(visible);
      const app = snapshot?.apps[64];
      if (app) yield* host.launch(app);
      return visible.map(({ key }) => loaded.get(key));
    }),
  });
  expect(icons.slice(0, 4)).toEqual([dataUrl, null, null, null]);
  expect(icons[64]).toBe(dataUrl);
  expect(requests).toEqual([
    { items: apps.slice(0, 64).map(({ id }) => ({ id, size: "largeIcon" })) },
    { items: [{ id: "test.app64", size: "largeIcon" }] },
    { id: "test.app64" },
  ]);
});
