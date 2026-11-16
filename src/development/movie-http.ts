import { getResponse, type RequestHandler } from "msw";

export function movieFetch(handlers: RequestHandler[]) {
  return async function fetchMovie(url: string | URL | Request, init?: RequestInit) {
    const response = await getResponse(handlers, new Request(url, init));
    if (!response) throw new Error("Unmatched movie mock request");
    return response;
  };
}
