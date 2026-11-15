import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import { focusManager, onlineManager, QueryClient, QueryObserver } from "@tanstack/preact-query";
import { Window } from "happy-dom";
import { HomeControl } from "./main";

const client = new QueryClient();
afterAll(() => wire.mockRestore());
const config = {
  mode: "synthetic",
  origin: "https://127.0.0.1:4443",
  credential: "desktop." + "x".repeat(32),
};
let calls = 0;
const wire = spyOn(globalThis, "fetch").mockImplementation(
  Object.assign(
    async () => {
      calls += 1;
      return Response.json({ availability: "available", state: "synthetic idle" });
    },
    { preconnect: globalThis.fetch.preconnect },
  ),
);
afterEach(() => {
  client.clear();
  calls = 0;
});

test("initial, callback, rendered and search-only reads share one fresh cache scope", async () => {
  try {
    const scope = HomeControl.createScope(client, config);
    await Promise.all([
      scope.prefetch("/settings"),
      scope.prefetch("/settings?local=one"),
      client.query(scope.options),
    ]);
    expect(calls).toBe(1);
    await scope.prefetch("/");
    await scope.prefetch("/settings");
    expect(calls).toBe(1);
    await client.invalidateQueries({ queryKey: scope.options.queryKey, refetchType: "none" });
    await scope.prefetch("/settings");
    expect(calls).toBe(2);
    scope.dispose();
  } catch (error) {
    expect(error === undefined).toBe(true);
  }
});

test("hidden and unrelated screens never initiate reads", async () => {
  try {
    const scope = HomeControl.createScope(client, config);
    await scope.prefetch("/settings", false);
    await scope.prefetch("/settings-other");
    await scope.prefetch("/");
    expect(calls).toBe(0);
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    scope.dispose();
  } catch (error) {
    expect(error === undefined).toBe(true);
  }
});

test("failed reads stay rejected until explicit refresh instead of retrying on omitted route callbacks", async () => {
  try {
    wire.mockImplementationOnce(
      Object.assign(
        async () => {
          calls += 1;
          throw new Error("wire credential");
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const scope = HomeControl.createScope(client, config);
    await scope.prefetch("/settings");
    expect(client.getQueryState(scope.options.queryKey)?.status).toBe("error");
    await scope.prefetch("/settings?local=one");
    await scope.prefetch("/settings", false);
    await scope.prefetch("/settings");
    expect(calls).toBe(1);
    await client.query(scope.options);
    expect(calls).toBe(2);
    scope.dispose();
  } catch (error) {
    expect(error === undefined).toBe(true);
  }
});

test("configuration and credential changes remove the old cache without secret keys", async () => {
  try {
    client.setQueryData(["unrelated"], "retained");
    const first = HomeControl.createScope(client, config);
    await first.prefetch("/settings");
    const second = HomeControl.createScope(client, {
      ...config,
      credential: "rotated." + "y".repeat(32),
    });
    expect(client.getQueryData(first.options.queryKey)).toBeUndefined();
    expect(second.options.queryKey).not.toEqual(first.options.queryKey);
    expect(JSON.stringify(second.options.queryKey)).not.toContain("rotated");
    expect(await first.read().catch((error: unknown) => error)).toEqual(
      new Error("Status scope ended"),
    );
    await first.prefetch("/settings");
    expect(calls).toBe(1);
    await second.prefetch("/settings");
    expect(calls).toBe(2);
    second.dispose();
    expect(client.getQueryData(["unrelated"])).toBe("retained");
    expect(client.getQueryCache().getAll()).toHaveLength(1);
  } catch (error) {
    expect(error === undefined).toBe(true);
  }
});

test("abandoned pending reads are aborted and a later return can read", async () => {
  try {
    let unrelatedAborted = false;
    let release: (() => void) | undefined;
    const unrelated = client
      .query({
        queryKey: ["unrelated"],
        queryFn: ({ signal }) => {
          signal.addEventListener("abort", () => {
            unrelatedAborted = true;
          });
          return new Promise<string>((resolve) => {
            release = () => resolve("retained");
          });
        },
      })
      .catch((error: unknown) => error);
    let aborted = false;
    wire.mockImplementationOnce(
      Object.assign(
        (input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            const request = new Request(input, init);
            request.signal.addEventListener(
              "abort",
              () => {
                aborted = true;
                reject(new Error("wire secret"));
              },
              { once: true },
            );
          }),
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const scope = HomeControl.createScope(client, config);
    const pending = scope.prefetch("/settings");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await scope.prefetch("/");
    await pending;
    expect(aborted).toBe(true);
    release?.();
    expect(await unrelated).toBe("retained");
    expect(unrelatedAborted).toBe(false);
    await scope.prefetch("/settings");
    expect(calls).toBe(1);
    scope.dispose();
  } catch (error) {
    expect(error === undefined).toBe(true);
  }
});

test("replacement cancels an old pending scope before removing its cached identity", async () => {
  try {
    let aborted = false;
    wire.mockImplementationOnce(
      Object.assign(
        (input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            const request = new Request(input, init);
            request.signal.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("wire credential"));
            });
          }),
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const old = HomeControl.createScope(client, config);
    const pending = old.prefetch("/settings");
    await new Promise((resolve) => setTimeout(resolve, 5));
    const next = HomeControl.createScope(client, {
      ...config,
      credential: "rotated." + "y".repeat(32),
    });
    await pending;
    expect(aborted).toBe(true);
    expect(client.getQueryData(old.options.queryKey)).toBeUndefined();
    next.dispose();
  } catch (error) {
    expect(error === undefined).toBe(true);
  }
});

test("offline reads reach the bounded wire instead of pausing indefinitely", async () => {
  onlineManager.setOnline(false);
  try {
    const scope = HomeControl.createScope(client, config);
    const outcome = await Promise.race([
      scope.prefetch("/settings").then(() => "settled"),
      new Promise((resolve) => setTimeout(() => resolve("paused"), 100)),
    ]);
    expect(outcome).toBe("settled");
    expect(calls).toBe(1);
    scope.dispose();
  } finally {
    onlineManager.setOnline(true);
  }
});

test("a rendered observer reconciles a stale prefetch cancelled by the departing observer", async () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const scope = HomeControl.createScope(client, config);
  const departing = new QueryObserver(client, scope.options);
  const unsubscribe = departing.subscribe(() => {});
  let cleanup = () => {};
  try {
    await scope.prefetch("/settings");
    await client.invalidateQueries({ queryKey: scope.options.queryKey, refetchType: "none" });
    let started: (() => void) | undefined;
    const startedRead = new Promise<void>((resolve) => {
      started = resolve;
    });
    wire.mockImplementationOnce(
      Object.assign(
        (input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            started?.();
            new Request(input, init).signal.addEventListener("abort", () =>
              reject(new Error("departing observer cancelled the prefetch")),
            );
          }),
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    const prefetch = scope.prefetch("/settings");
    await startedRead;
    unsubscribe();
    await prefetch;
    const arriving = new QueryObserver(client, scope.options);
    const result = new Promise<string>((resolve) => {
      cleanup = arriving.subscribe((value) => {
        if (value.isSuccess && value.fetchStatus === "idle") resolve("reconciled");
      });
    });
    const outcome = await Promise.race([
      result,
      new Promise((resolve) => setTimeout(() => resolve("not reconciled"), 100)),
    ]);
    expect(outcome).toBe("reconciled");
    expect(calls).toBe(2);
  } catch (error) {
    expect(error === undefined).toBe(true);
  } finally {
    cleanup();
    unsubscribe();
    scope.dispose();
    client.clear();
    await browser.happyDOM.close();
  }
});

test("rendered reads stay silent while hidden, on ambient focus/reconnect, and after a failed read", async () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
  const scope = HomeControl.createScope(client, config);
  client.mount();
  const observer = new QueryObserver(client, scope.options);
  const unsubscribe = observer.subscribe(() => {});
  let cleanup = () => {};
  try {
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toBe(0);
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    await scope.prefetch("/settings");
    expect(calls).toBe(1);
    await client.invalidateQueries({ queryKey: scope.options.queryKey, refetchType: "none" });
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toBe(1);
    wire.mockImplementationOnce(
      Object.assign(
        async () => {
          calls += 1;
          return new Response("wire failure", { status: 500 });
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    await client.query(scope.options).catch(() => {});
    expect(calls).toBe(2);
    unsubscribe();
    const next = new QueryObserver(client, scope.options);
    cleanup = next.subscribe(() => {});
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toBe(2);
    await scope.prefetch("/settings");
    expect(calls).toBe(2);
    await client.query(scope.options);
    expect(calls).toBe(3);
  } catch (error) {
    expect(error === undefined).toBe(true);
  } finally {
    cleanup();
    unsubscribe();
    scope.dispose();
    client.unmount();
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
    client.clear();
    await browser.happyDOM.close();
  }
});
