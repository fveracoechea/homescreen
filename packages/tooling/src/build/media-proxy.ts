import { z } from "zod";
import { MediaRpcs } from "@homescreen/contracts/media/main";

export function createMediaProxy(port: number) {
  const url = `http://127.0.0.1:${z.int().min(1).max(65535).parse(port)}${MediaRpcs.path}`;
  return async function read(body: ArrayBuffer, signal: AbortSignal) {
    try {
      const response = await fetch(url, {
        method: "POST",
        body,
        headers: { "content-type": "application/json" },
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
