import { timingSafeEqual } from "node:crypto";
import { Config } from "../config/main";
import type { HostSettings } from "../config/main";
import { listen } from "./listener";
import type { ListenInput } from "./listener";

interface AccessInput extends Pick<HostSettings, "credentials" | "origins"> {
  readPaths?: readonly string[];
  actionPath?: "/actions/synthetic-press";
}

export interface AccessState {
  credentials: HostSettings["credentials"];
  readonly origins: ReadonlySet<string>;
  readonly readPaths: ReadonlySet<string>;
  readonly actionPath: AccessInput["actionPath"];
}

interface AdmissionInput {
  state: AccessState;
  request: Request;
  headers: Headers;
}

interface PreflightInput extends Omit<AdmissionInput, "state"> {
  origin: string | null;
  method: string;
}

type AdmissionStatus = 200 | 204 | 401 | 403 | 404 | 405 | 413 | 431;

export const Access = {
  prepare(input: AccessInput): AccessState {
    return {
      credentials: input.credentials,
      origins: new Set(input.origins),
      readPaths: new Set(input.readPaths ?? ["/status/primary"]),
      actionPath: input.actionPath,
    };
  },
  admit(state: AccessState, request: Request) {
    const headers = new Headers({ "cache-control": "no-store", vary: "Origin" });
    const status = admissionStatus({ state, request, headers });
    return { status, headers };
  },
  replaceCredentials(state: AccessState, input: unknown) {
    state.credentials = Config.parseCredentials(input);
  },
  listen(input: ListenInput) {
    return listen(input);
  },
};

function authenticated(state: AccessState, request: Request) {
  const authorization = request.headers.get("authorization");
  const match = /^Bearer ([a-z0-9-]{1,32})\.([A-Za-z0-9_-]{32,128})$/.exec(
    // Stryker disable next-line StringLiteral: Any nonmatching absent-header fallback denies access; no static replacement provisions a credential.
    authorization ?? "",
  );
  if (!match) return false;
  const credential = state.credentials.find((item) => item.id === match[1]);
  if (!credential || !match[2]) return false;
  const digest = new Bun.CryptoHasher("sha256").update(match[2]).digest();
  return timingSafeEqual(digest, Buffer.from(credential.sha256, "hex"));
}

function admissionStatus(input: AdmissionInput): AdmissionStatus {
  const { state, request, headers } = input;
  const ingress = ingressStatus(request);
  if (ingress !== 200) return ingress;
  const origin = request.headers.get("origin");
  if (origin !== null && !state.origins.has(origin)) return 403;
  if (origin !== null) headers.set("access-control-allow-origin", origin);
  const url = new URL(request.url);
  const action = state.actionPath !== undefined && url.pathname === state.actionPath;
  if ((!state.readPaths.has(url.pathname) && !action) || url.search) return 404;
  const method = action ? "POST" : "GET";
  if (request.method === "OPTIONS") return preflight({ request, headers, origin, method });
  if (request.method !== method) return 405;
  return authenticated(state, request) ? 200 : 401;
}

function ingressStatus(request: Request): 200 | 413 | 431 {
  let headerBytes = 0;
  for (const [name, value] of request.headers) headerBytes += name.length + value.length;
  if (headerBytes > 4096 || request.url.length > 512) return 431;
  if (
    request.body ||
    request.headers.has("transfer-encoding") ||
    (request.headers.has("content-length") && request.headers.get("content-length") !== "0")
  )
    return 413;
  return 200;
}

function preflight(input: PreflightInput): 204 | 403 {
  const { request, headers, origin, method } = input;
  if (
    origin === null ||
    request.headers.get("access-control-request-method") !== method ||
    request.headers.get("access-control-request-headers")?.toLowerCase() !== "authorization"
  )
    return 403;
  headers.set("access-control-allow-methods", method);
  headers.set("access-control-allow-headers", "Authorization");
  return 204;
}
