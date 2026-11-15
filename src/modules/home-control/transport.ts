import type { FetchEsque } from "@better-fetch/fetch";
import type { Configuration } from "./validation";

async function body(response: Response, signal: AbortSignal) {
  const stream = response.body;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  if (!stream) return new Blob();
  await stream.pipeTo(
    new WritableStream<Uint8Array>({
      write(value) {
        size += value.byteLength;
        if (size > (response.ok ? 16384 : 4096)) throw new Error();
        chunks.push(new Uint8Array(value));
      },
    }),
    { signal },
  );
  return new Blob(chunks);
}

export function createTransport(settings: Configuration): FetchEsque {
  return async function boundedFetch(input, init) {
    const request = new Request(input, init);
    if (new URL(request.url).origin !== settings.origin || request.method !== "GET")
      throw new Error("Status request failed");
    const controller = new AbortController();
    const cancel = () => controller.abort();
    request.signal.addEventListener("abort", cancel);
    if (request.signal.aborted) cancel();
    const totalTimer = setTimeout(cancel, settings.totalMs);
    let bodyTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      controller.signal.throwIfAborted();
      const response = await fetch(request, {
        signal: controller.signal,
        redirect: "error",
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      bodyTimer = setTimeout(cancel, settings.bodyMs);
      const content = await body(response, controller.signal);
      if (!response.ok)
        throw new Error(
          response.status === 401 || response.status === 403
            ? "Status access rejected"
            : "Status request failed",
        );
      return new Response(content, { headers: { "content-type": "application/json" } });
    } catch (error) {
      if (error instanceof Error && error.message === "Status access rejected") throw error;
      throw new Error("Status request failed");
    } finally {
      clearTimeout(totalTimer);
      clearTimeout(bodyTimer);
      request.signal.removeEventListener("abort", cancel);
    }
  };
}
