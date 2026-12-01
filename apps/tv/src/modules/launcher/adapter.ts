import { TvHost, type HostSelection } from "../tv-host/main";
import { tvHost } from "../../runtime";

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
  check?(this: void, input: TargetRequest): Promise<"installed" | "missing">;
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
  target: LaunchRequest;
}): Promise<unknown> {
  const { Bridge, target } = input;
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
        "luna://com.webos.applicationManager/launch",
        JSON.stringify({ id: appId, params }),
      );
    } catch {
      finish(new Error("TV integration failed. Try again."));
    }
  });
}

function launchAdapter(selection: HostSelection): TvAdapter {
  const { scope, kind } = selection;
  if (kind === "demo") {
    return {
      scope,
      kind,
      async launch({ appId, signal }) {
        throwIfAborted(signal);
        if (selection.mixed && appId === "com.peacock.tv")
          throw new Error("Simulated launch failure. No app was launched.");
      },
    };
  }
  if (kind === "unsupported") {
    return {
      scope,
      kind,
      async launch() {
        throw new Error("This runtime does not support webOS app launches.");
      },
    };
  }
  return {
    scope,
    kind,
    async launch(target) {
      await nativeRequest({ Bridge: selection.Bridge, target });
    },
  };
}

export const launcherAdapter = launchAdapter(tvHost);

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
    adapter = launchAdapter(TvHost.select(host, mode));
    selections.set(mode, adapter);
  }
  return adapter;
}
