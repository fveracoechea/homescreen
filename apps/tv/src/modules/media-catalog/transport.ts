export async function transport(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(
    input instanceof Request ? input : new URL(String(input), location.href),
    init,
  );
  const url = new URL(request.url);
  if (
    url.origin !== location.origin ||
    request.method !== "GET" ||
    !/^\/media\/(catalog|discovery|movies\/[1-9]\d{0,8})$/.test(url.pathname)
  )
    throw new Error("Invalid movie request");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(request, {
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.any([request.signal, controller.signal]),
    });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json"))
      throw new Error();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let bytes = 0;
    if (!response.body) throw new Error();
    for await (const chunk of response.body) {
      bytes += chunk.byteLength;
      if (bytes > 262144) {
        controller.abort();
        throw new Error();
      }
      chunks.push(new Uint8Array(chunk));
    }
    return new Response(new Blob(chunks), {
      status: response.status,
      headers: { "content-type": "application/json" },
    });
  } catch {
    throw new Error("Movie data is unavailable");
  } finally {
    clearTimeout(timer);
  }
}
