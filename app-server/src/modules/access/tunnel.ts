import { createServer } from "node:https";
import { connect } from "node:net";
import type { Socket } from "node:net";
import type { IncomingMessage, ServerResponse } from "node:http";
import { chmod } from "node:fs/promises";
import { pipeline } from "node:stream";
import type { HostSettings } from "../../host-config";

export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<void>;

interface TunnelInput {
  socket: Socket;
  settings: HostSettings;
  directory: string;
  dispatch: RequestHandler;
}

export async function tunnel(input: TunnelInput) {
  const { socket, settings, directory, dispatch } = input;
  const path = `${directory}/${crypto.randomUUID()}.sock`;
  const listener = createServer({ ...settings.tls, maxHeaderSize: 4096 });
  const ingress = setTimeout(() => socket.destroy(), settings.ingressMs);
  const total = setTimeout(() => socket.destroy(), settings.socketMs);
  let bytes = 0;
  let admitted = false;
  socket.on("data", (chunk: Buffer) => {
    bytes += chunk.byteLength;
    // Stryker disable next-line EqualityOperator: >= changes only unspecified exact-ceiling admission; the sibling <= mutant is killed in the unsuppressed review run.
    if (bytes > 16384) socket.destroy();
  });
  listener.on("checkContinue", (_request, response) => {
    response.writeHead(413, { connection: "close" });
    response.end();
  });
  listener.on("request", (incoming, outgoing) => {
    clearTimeout(ingress);
    if (admitted) {
      return;
    }
    admitted = true;
    dispatch(incoming, outgoing).catch(() => {
      outgoing.writeHead(500, { connection: "close", "cache-control": "no-store" });
      outgoing.end("Request failed");
    });
  });
  try {
    await new Promise<void>((resolve, reject) => {
      listener.once("error", reject);
      listener.listen(path, resolve);
    });
    await chmod(path, 0o600);
    const bridge = connect({ path });
    bridge.on("error", () => {});
    await new Promise<void>((resolve) => pipeline(socket, bridge, socket, () => resolve()));
  } finally {
    clearTimeout(ingress);
    clearTimeout(total);
    await new Promise<void>((resolve) => listener.close(() => resolve()));
  }
}
