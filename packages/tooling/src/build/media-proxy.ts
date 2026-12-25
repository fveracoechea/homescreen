import { MediaRecoveryRetry, MediaRpcs } from "@homescreen/contracts/media/main";
import { Schema } from "effect";

const decodeProxyConfig = Schema.decodeUnknownSync(
  Schema.Struct({ MEDIA_PORT: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 65535 })) }),
);

export function createMediaProxy(port: number) {
  const { MEDIA_PORT } = decodeProxyConfig({ MEDIA_PORT: port });
  const url = `http://127.0.0.1:${MEDIA_PORT}${MediaRpcs.path}`;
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
      const allowRecovery = response.headers.get(MediaRpcs.recoveryHeader) === MediaRecoveryRetry;
      return new Response(response.body, {
        status: response.status,
        headers: {
          "content-type": response.headers.get("content-type") ?? "application/octet-stream",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          ...(allowRecovery ? { [MediaRpcs.recoveryHeader]: MediaRecoveryRetry } : {}),
        },
      });
    } catch {
      return Response.json({ error: "Movie server is unavailable" }, { status: 503 });
    }
  };
}
