import { timingSafeEqual } from "node:crypto";
import { Config } from "../config";
import type { CompanionConfig } from "../config";
import { listen } from "./listener";

function create(
  settings: Pick<CompanionConfig, "credentials" | "origins">,
  readPaths: readonly string[] = ["/status/primary"],
  actionPath?: "/actions/synthetic-press",
) {
  let credentials = Config.parseCredentials(settings.credentials);
  const origins = new Set(settings.origins);
  const paths = new Set(readPaths);

  function authenticated(request: Request) {
    const authorization = request.headers.get("authorization");
    const match = /^Bearer ([a-z0-9-]{1,32})\.([A-Za-z0-9_-]{32,128})$/.exec(
      // Stryker disable next-line StringLiteral: Any nonmatching absent-header fallback denies access; no static replacement provisions a credential.
      authorization ?? "",
    );
    if (!match) return false;
    const credential = credentials.find((item) => item.id === match[1]);
    if (!credential || !match[2]) return false;
    const digest = new Bun.CryptoHasher("sha256").update(match[2]).digest();
    return timingSafeEqual(digest, Buffer.from(credential.sha256, "hex"));
  }

  function admit(request: Request) {
    const headers = new Headers({ "cache-control": "no-store", vary: "Origin" });
    const status = admissionStatus(request, headers);
    return { status, headers };
  }

  function admissionStatus(request: Request, headers: Headers): number {
    const ingress = ingressStatus(request);
    if (ingress !== 200) return ingress;
    const origin = request.headers.get("origin");
    if (origin !== null && !origins.has(origin)) return 403;
    if (origin !== null) headers.set("access-control-allow-origin", origin);
    const url = new URL(request.url);
    const action = actionPath !== undefined && url.pathname === actionPath;
    if ((!paths.has(url.pathname) && !action) || url.search) return 404;
    const method = action ? "POST" : "GET";
    if (request.method === "OPTIONS") return preflight(request, headers, origin, method);
    if (request.method !== method) return 405;
    return authenticated(request) ? 200 : 401;
  }

  function replaceCredentials(input: unknown) {
    credentials = Config.parseCredentials(input);
  }

  return { admit, replaceCredentials };
}

function ingressStatus(request: Request) {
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

function preflight(request: Request, headers: Headers, origin: string | null, method: string) {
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

export const Access = { create, listen };
