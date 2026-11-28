import { z } from "zod";

export function isMediaProxyPath(path: string) {
  return /^\/media\/(catalog|discovery|weather|(?:movies|tv)(?:\/.*)?)$/.test(path);
}

export function createMediaProxy(port: number) {
  const origin = `http://127.0.0.1:${z.int().min(1).max(65535).parse(port)}`;
  return async function read(path: string, signal: AbortSignal) {
    const url = new URL(path, origin);
    if (url.origin !== origin || !isMediaProxyPath(url.pathname))
      throw new Error("Invalid movie proxy request");
    try {
      const response = await fetch(url, {
        method: "GET",
        signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        redirect: "error",
        credentials: "omit",
        proxy: false,
      });
      return new Response(response.body, {
        status: response.status,
        headers: {
          "content-type": response.headers.get("content-type") ?? "application/octet-stream",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      return Response.json({ error: "Movie server is unavailable" }, { status: 503 });
    }
  };
}
