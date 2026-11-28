import { Env } from "../../env";

export interface TargetRequest {
  appId: string;
  signal: AbortSignal;
}

interface LaunchRequest extends TargetRequest {
  params?: Record<string, string>;
}

export interface TvAdapter {
  scope: string;
  kind: "native" | "demo" | "unsupported";
  check(this: void, input: TargetRequest): Promise<"installed" | "missing">;
  launch(this: void, input: LaunchRequest): Promise<void>;
}

interface ServiceBridge {
  onservicecallback: (message: string) => void;
  call(uri: string, parameters: string): void;
  cancel(): void;
}

interface NativeHost {
  document: unknown;
  location?: { search: string };
  PalmSystem?: unknown;
  PalmServiceBridge?: new () => ServiceBridge;
}

const adapters = new WeakMap<object, Map<string, TvAdapter>>();

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw signal.reason ?? new Error("TV request cancelled.");
}

function serviceFailure(code: unknown): Error {
  switch (code) {
    case -101:
      return new Error("The app was not found. Retry the installation check.");
    case -102:
      return new Error("The app is locked. Unlock it in TV settings, then try again.");
    case -103:
    case -104:
      return new Error("TV security restrictions prevented this request.");
    case -106:
      return new Error("This app type cannot be launched.");
    default:
      return new Error("The TV request failed or permission was denied. Try again.");
  }
}

function nativeRequest(input: {
  Bridge: new () => ServiceBridge;
  method: "getAppLoadStatus" | "launch";
  target: LaunchRequest;
}): Promise<unknown> {
  const { Bridge, method, target } = input;
  const { appId, signal, params } = target;
  throwIfAborted(signal);
  return new Promise((resolve, reject) => {
    const bridge = new Bridge();
    let settled = false;
    function finish(error?: unknown, result?: unknown) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      bridge.onservicecallback = () => {};
      try {
        bridge.cancel();
      } catch {
        // A broken native cleanup must not leave the request pending.
      }
      if (error) reject(error);
      else resolve(result);
    }

    function abort() {
      finish(signal.reason ?? new Error("TV request cancelled."));
    }

    const timeout = setTimeout(() => finish(new Error("TV request timed out. Try again.")), 5000);
    signal.addEventListener("abort", abort, { once: true });
    bridge.onservicecallback = (message) => {
      if (settled) return;
      try {
        const result: unknown = JSON.parse(message);
        if (!result || typeof result !== "object" || !("returnValue" in result))
          throw new Error("Invalid TV response. Try again.");
        if (result.returnValue !== true || ("errorCode" in result && result.errorCode !== 0))
          throw serviceFailure("errorCode" in result ? result.errorCode : undefined);
        finish(undefined, result);
      } catch (error) {
        finish(error);
      }
    };
    try {
      bridge.call(
        `luna://com.webos.applicationManager/${method}`,
        JSON.stringify(method === "launch" ? { id: appId, params } : { appId }),
      );
    } catch {
      finish(new Error("TV integration failed. Try again."));
    }
  });
}

function selectAdapter(host: NativeHost, mode: string): TvAdapter {
  const Bridge = host.PalmServiceBridge;
  const supported =
    host.PalmSystem !== null && typeof host.PalmSystem === "object" && typeof Bridge === "function";
  if (Env.mode === "development" && (mode === "demo" || (mode === "auto" && !supported))) {
    const mixed = new URLSearchParams(host.location?.search).get("launcherScenario") === "mixed";
    return {
      scope: mixed ? "browser-demo-mixed" : "browser-demo",
      kind: "demo",
      async check({ appId, signal }) {
        throwIfAborted(signal);
        if (mixed && appId === "spotify-beehive")
          throw new Error("Simulated check failure. Installation is unknown.");
        if (mixed && (appId === "netflix" || appId === "com.tbsniller.smarttwitchwebostv"))
          return "missing";
        return "installed";
      },
      async launch({ appId, signal }) {
        throwIfAborted(signal);
        if (mixed && appId === "com.peacock.tv")
          throw new Error("Simulated launch failure. No app was launched.");
      },
    };
  }
  if (!supported || !Bridge || mode === "demo") {
    return {
      scope: "unsupported",
      kind: "unsupported",
      async check() {
        throw new Error("This runtime does not support webOS app launches.");
      },
      async launch() {
        throw new Error("This runtime does not support webOS app launches.");
      },
    };
  }
  return {
    scope: "webos-application-manager",
    kind: "native",
    async check(target) {
      const result = await nativeRequest({ Bridge, method: "getAppLoadStatus", target });
      if (!result || typeof result !== "object" || !("exist" in result))
        throw new Error("Invalid installation response. Try again.");
      if (typeof result.exist !== "boolean")
        throw new Error("Invalid installation response. Try again.");
      return result.exist ? "installed" : "missing";
    },
    async launch(target) {
      await nativeRequest({ Bridge, method: "launch", target });
    },
  };
}

export function adapterFor(input: {
  host: NativeHost;
  mode: "auto" | "demo" | "runtime";
}): TvAdapter {
  const { host, mode } = input;
  let selections = adapters.get(host);
  if (!selections) {
    selections = new Map();
    adapters.set(host, selections);
  }
  let adapter = selections.get(mode);
  if (!adapter) {
    adapter = selectAdapter(host, mode);
    selections.set(mode, adapter);
  }
  return adapter;
}
