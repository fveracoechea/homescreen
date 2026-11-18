import { z } from "zod";
import type { FetchEsque } from "@better-fetch/fetch";

const transportConfig = z.strictObject({
  origin: z.url().pipe(
    z.string().refine((value) => {
      const url = new URL(value);
      const loopback = url.hostname === "127.0.0.1" || url.hostname === "[::1]";
      return (
        url.origin === value &&
        (url.protocol === "https:" || (url.protocol === "http:" && loopback))
      );
    }),
  ),
  totalMs: z.int().min(1).max(60_000).default(5_000),
  bodyMs: z.int().min(1).max(60_000).default(2_000),
  maxSuccessBytes: z.int().min(1).max(1_048_576).default(16_384),
  maxErrorBytes: z.int().min(1).max(1_048_576).default(4_096),
  ca: z.string().min(1).optional(),
  postPath: z.literal("/api/services/input_button/press").optional(),
});

export type TransportConfig = z.input<typeof transportConfig>;

interface MethodInput {
  method: string;
  url: URL;
  postPath: string | undefined;
}

interface BodyInput {
  response: Response;
  limit: number;
}

function methodAllowed(input: MethodInput) {
  const { method, url, postPath } = input;
  return method === "GET" || (method === "POST" && postPath === url.pathname && !url.search);
}

async function readBody(input: BodyInput): Promise<Blob> {
  const { response, limit } = input;
  const body: ReadableStream<Uint8Array> | null = response.body;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  if (!body) return new Blob();
  for await (const value of body) {
    size += value.byteLength;
    if (size > limit) throw new Error();
    chunks.push(new Uint8Array(value));
  }
  return new Blob(chunks);
}

export const Http = {
  /** Binds transport authority and limits without sharing per-request cancellation. */
  createTransport(config: TransportConfig): FetchEsque {
    const parsed = transportConfig.safeParse(config);
    if (!parsed.success) throw new Error("Invalid HTTP configuration");
    const settings = parsed.data;
    return async function boundedFetch(input, init) {
      const controller = new AbortController();
      const totalTimer = setTimeout(() => controller.abort(), settings.totalMs);
      let bodyTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        const url = new URL(request.url);
        if (
          url.origin !== settings.origin ||
          url.username ||
          url.password ||
          !methodAllowed({ method: request.method, url, postPath: settings.postPath })
        )
          throw new Error();
        const signal = AbortSignal.any([request.signal, controller.signal]);
        const response = await fetch(request, {
          signal,
          redirect: "manual",
          proxy: false,
          ...(settings.ca ? { tls: { ca: settings.ca } } : {}),
        });
        bodyTimer = setTimeout(() => controller.abort(), settings.bodyMs);
        const body = await readBody({
          response,
          limit: response.ok ? settings.maxSuccessBytes : settings.maxErrorBytes,
        });
        if (!response.ok) throw new Error();
        return new Response(response.body === null ? null : body, {
          status: response.status,
          headers: {
            "content-type": response.headers.get("content-type") ?? "application/octet-stream",
          },
        });
      } catch {
        throw new Error("HTTP request failed");
      } finally {
        clearTimeout(totalTimer);
        clearTimeout(bodyTimer);
      }
    };
  },
};
