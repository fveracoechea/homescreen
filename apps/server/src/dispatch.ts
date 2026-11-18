// The reviewed ingress uses private node:https sockets; Bun has no equivalent bounded TLS tunnel.
import type { IncomingMessage, ServerResponse } from "node:http";

interface DispatchInput {
  fetch: (request: Request) => Response | Promise<Response>;
  incoming: IncomingMessage;
  outgoing: ServerResponse;
}

export async function dispatch(input: DispatchInput) {
  const { fetch, incoming, outgoing } = input;
  const headers = new Headers();
  for (const [name, values] of Object.entries(incoming.headersDistinct))
    headers.append(name, String(values));
  const controller = new AbortController();
  const cancel = () => controller.abort();
  outgoing.once("close", cancel);
  try {
    const request = new Request(`https://127.0.0.1${incoming.url}`, {
      method: String(incoming.method),
      headers,
      signal: controller.signal,
    });
    const response = await fetch(request);
    response.headers.set("connection", "close");
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(await response.text());
  } finally {
    outgoing.off("close", cancel);
  }
}
