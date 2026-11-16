import { getResponse, type RequestHandler } from "msw";

export function movieFetch(handlers: RequestHandler[]) {
  return async function fetchMovie(url: string | URL | Request, init?: RequestInit) {
    const request = new Request(url, init);
    request.signal.throwIfAborted();
    let cancel = () => {};
    const cancelled = new Promise<never>((_, reject) => {
      cancel = () => reject(new DOMException("Mock request cancelled", "AbortError"));
      request.signal.addEventListener("abort", cancel, { once: true });
    });
    const response = await Promise.race([getResponse(handlers, request), cancelled]).finally(() =>
      request.signal.removeEventListener("abort", cancel),
    );
    if (!response) throw new Error("Unmatched movie mock request");
    if (response.type === "error") throw new TypeError("Mock network request failed");
    return response;
  };
}
